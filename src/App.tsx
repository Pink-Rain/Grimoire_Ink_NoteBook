/**
 * Ink Notebook sur Android : l'app (dossier web/, fabriqué depuis la maquette) dans une WebView.
 * Ce fichier s'occupe de ce que la page ne sait pas faire seule : enregistrer dans les fichiers de l'app
 * (src/android/storage.ts), la connexion Google (src/android/google.ts), les mises à jour
 * (src/platform/updates.ts), le bouton Retour, le clavier, et l'enregistrement quand l'app passe en arrière-plan.
 * Le pont côté page : src/android/bridge.ts et app/host.js. Sur PC, la page est servie par Electron (desktop/).
 */
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, Linking, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { bridgeScript } from './android/bridge';
import { openFile } from './android/files';
import * as google from './android/google';
import * as store from './android/storage';
import { currentWeb } from './android/live';
import { checkForUpdates, installUpdate, onApplyLight, setWebVersion, useUpdateState } from './platform/updates';

const PAPER = { light: '#fbfbf8', dark: '#0e0e0f' };

type Ops = Record<string, (...args: any[]) => unknown>;

export default function App() {
  const web = useRef<{ injectJavaScript(js: string): void } | null>(null);
  const update = useUpdateState();
  const scheme = useColorScheme();
  const [chrome, setChrome] = useState({ bg: scheme === 'light' ? PAPER.light : PAPER.dark, dark: scheme !== 'light' });

  const inject = useCallback((js: string) => web.current?.injectJavaScript(`try{${js}}catch(e){};true;`), []);
  // l'intérieur de l'app : celui de l'APK, ou une mise à jour légère plus récente (src/android/live.ts)
  const [start, setStart] = useState<{ uri: string; version: string } | null>(null);
  useEffect(() => {
    currentWeb().then((w) => {
      setWebVersion(w.version);
      setStart(w);
    });
  }, []);
  // « Recharger » : la page finit d'enregistrer, puis on charge la nouvelle version, sans fermer l'app
  const afterPause = useRef<(() => void) | null>(null);
  useEffect(() => {
    onApplyLight((uri, version) => {
      const go = () => {
        afterPause.current = null;
        setStart({ uri, version });
      };
      afterPause.current = go;
      inject(`window.NBAndroid && NBAndroid._event('pause')`);
      setTimeout(() => afterPause.current === go && go(), 2500);
    });
  }, [inject]);

  // l'état des mises à jour, transmis à la page (Réglages)
  useEffect(() => {
    inject(`window.NBAndroid && NBAndroid._event('update', ${JSON.stringify(update)})`);
  }, [update, inject]);

  // l'app passe en arrière-plan : la page finit d'enregistrer
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') inject(`window.NBAndroid && NBAndroid._event('pause')`);
    });
    return () => sub.remove();
  }, [inject]);

  // le bouton Retour : la page ferme ce qui est ouvert, sinon on quitte
  // (window.nbBack et pas nbBack tout court : un autre nom global pourrait le cacher, comme en 0.6.0-0.6.1)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      inject(`if (!(window.nbBack && window.nbBack())) NBAndroid.call('exit')`);
      return true;
    });
    return () => sub.remove();
  }, [inject]);

  // le clavier : l'app est « bord à bord » (Android 15+), le clavier se pose donc par-dessus la page sans la rétrécir.
  // On réserve sa hauteur en bas : la page rétrécit, et ce qu'on écrit reste au-dessus du clavier (voir app/telephone.js).
  // React Native donne la hauteur au-dessus de la barre de navigation, que SafeAreaView laisse déjà libre.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(Math.max(0, Math.round(e.endCoordinates.height))));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const ops: Ops = {
    load: () => store.load(),
    save: (text: string) => store.save(text),
    mediaGet: (k: string) => store.mediaGet(k),
    mediaPut: (k: string, v: string) => store.mediaPut(k, v),
    mediaList: () => store.mediaList(),
    googleInfo: () => google.info(),
    googleSignIn: () => google.signIn(),
    googleSignOut: () => google.signOut(),
    googleRequest: (r: google.HttpRequest) => google.request(r),
    updateCheck: async () => {
      await checkForUpdates();
      return null;
    },
    updateInstall: () => installUpdate(),
    chrome: (c: { bg: string; dark: boolean }) => setChrome(c),
    openFile: (name: string, mime: string, data: string) => openFile(name, mime, data),
    exit: () => BackHandler.exitApp(),
    paused: () => {
      afterPause.current?.();
      return null;
    },
  };

  const onMessage = async (e: WebViewMessageEvent) => {
    let msg: { id: number; op: string; args: unknown[] };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    const fn = ops[msg.op];
    try {
      if (!fn) throw new Error('Opération inconnue : ' + msg.op);
      const v = await fn(...(msg.args || []));
      inject(`NBAndroid._reply(${msg.id}, true, ${JSON.stringify(v === undefined ? null : v)})`);
    } catch (err) {
      inject(`NBAndroid._reply(${msg.id}, false, ${JSON.stringify(err instanceof Error ? err.message : String(err))})`);
    }
  };

  if (!start) return <SafeAreaProvider><SafeAreaView style={[styles.root, { backgroundColor: chrome.bg }]} /></SafeAreaProvider>;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.root, { backgroundColor: chrome.bg }]} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style={chrome.dark ? 'light' : 'dark'} />
        <View style={[styles.root, { paddingBottom: keyboard }]}>
          <WebView
            ref={web as never}
            key={start.uri}
            source={{ uri: start.uri }}
            style={{ backgroundColor: chrome.bg }}
            originWhitelist={['*']}
            injectedJavaScriptBeforeContentLoaded={bridgeScript(start.version)}
            onMessage={onMessage}
            onLoadEnd={() => inject(`window.NBAndroid && NBAndroid._event('update', ${JSON.stringify(update)})`)}
            javaScriptEnabled
            domStorageEnabled
            allowFileAccess
            allowFileAccessFromFileURLs
            allowUniversalAccessFromFileURLs
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            allowsInlineMediaPlayback
            setSupportMultipleWindows={false}
            overScrollMode="never"
            textZoom={100}
            onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => {
              // la page de l'app (et les intégrations dans les notes) restent ici ; un lien vers un site s'ouvre dans le navigateur
              if (req.url.startsWith('file://') || req.url.startsWith('about:') || req.url.startsWith('data:') || req.url.startsWith('blob:')) return true;
              if (req.isTopFrame === false) return true;
              Linking.openURL(req.url).catch(() => {});
              return false;
            }}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
