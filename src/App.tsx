/**
 * Coquille de test de Note Book.
 * Ce n'est pas encore l'application : cet écran sert seulement à vérifier que l'installation (.exe, APK)
 * et les mises à jour automatiques fonctionnent, avant que l'app soit codée. Il sera remplacé par la vraie app.
 */
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { APP_VERSION, checkForUpdates, installUpdate, updatesSupported, useUpdateState, type UpdateState } from './platform/updates';

const PAPIER = { paper: '#fbfbf8', ink: '#0e0e0f' };
const NUIT = { paper: '#0e0e0f', ink: '#fbfbf8' };
const SERIF = Platform.select({ android: 'serif', default: 'Georgia, serif' });
const MONO = Platform.select({ android: 'monospace', default: 'Consolas, monospace' });

/** Ce qu'on dit de la mise à jour, et l'action proposée (s'il y en a une). */
function describe(s: UpdateState): { text: string; action?: { label: string; run: () => void } } {
  switch (s.status) {
    case 'checking':
      return { text: 'Recherche d’une mise à jour…' };
    case 'latest':
      return { text: 'À jour', action: { label: 'Vérifier', run: () => void checkForUpdates() } };
    case 'available':
      return { text: `Version ${s.version} disponible`, action: { label: 'Mettre à jour', run: installUpdate } };
    case 'downloading':
      return { text: `Téléchargement de la version ${s.version}… ${s.percent} %` };
    case 'apk-ready':
      return { text: `Version ${s.version} téléchargée`, action: { label: 'Installer', run: installUpdate } };
    case 'ready':
      return { text: `Version ${s.version} prête`, action: { label: s.light ? 'Recharger' : 'Redémarrer', run: installUpdate } };
    case 'installing':
      return { text: 'Installation…' };
    case 'error':
      return { text: s.message, action: { label: 'Réessayer', run: () => void checkForUpdates() } };
    default:
      return { text: '', action: { label: 'Vérifier les mises à jour', run: () => void checkForUpdates() } };
  }
}

export default function App() {
  const t = useColorScheme() === 'dark' ? NUIT : PAPIER;
  const update = useUpdateState();
  const u = describe(update);
  const faint = { color: t.ink, opacity: 0.55 };

  return (
    <View style={[styles.root, { backgroundColor: t.paper }]}>
      <StatusBar style={t === NUIT ? 'light' : 'dark'} />
      <Text style={[styles.suite, faint, { fontFamily: MONO }]}>GRIMOIRE</Text>
      <Text style={[styles.title, { color: t.ink, fontFamily: SERIF }]}>Note Book</Text>
      <Text style={[styles.line, faint, { fontFamily: SERIF }]}>Coquille de test · version {APP_VERSION}</Text>
      {updatesSupported && (
        <View style={styles.update}>
          {!!u.text && <Text style={[styles.small, faint, { fontFamily: MONO }]}>{u.text}</Text>}
          {u.action && (
            <Pressable onPress={u.action.run} hitSlop={12}>
              <Text style={[styles.small, styles.link, { color: t.ink, fontFamily: MONO }]}>{u.action.label}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  suite: { fontSize: 11, letterSpacing: 4, marginBottom: 6 },
  title: { fontSize: 44, marginBottom: 14 },
  line: { fontSize: 16, fontStyle: 'italic' },
  update: { marginTop: 40, alignItems: 'center', gap: 10 },
  small: { fontSize: 12, letterSpacing: 0.5, textAlign: 'center' },
  link: { textDecorationLine: 'underline' },
});
