import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Card, SectionLabel } from '@/components/Card';
import { NeonButton } from '@/components/NeonButton';
import { useAuth } from '@/lib/auth';
import { C, F, radius, textGlow } from '@/lib/theme';

const REMEMBERED_EMAIL_KEY = 'iron-login-email';

function rememberedEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

function rememberEmail(email: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
  } catch {}
}

function friendlyError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Incorrect email or password.';
  if (/email not confirmed/i.test(message)) {
    return 'This account is not confirmed yet. Confirm it in Supabase → Authentication → Users.';
  }
  return message;
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(email, password);
    if (result.error) {
      setError(friendlyError(result.error));
      setBusy(false);
      return;
    }
    rememberEmail(email.trim());
    setPassword('');
    setBusy(false);
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={[styles.wordmark, { color: C.green }, textGlow(C.green, 18, 0.7)]}>
              IRON
            </Text>
            <SectionLabel>P90X3 Classic &amp; Lean · private log</SectionLabel>
          </View>

          <Card style={styles.card}>
            <SectionLabel color={C.cyan}>Sign in</SectionLabel>
            <Text style={styles.lede}>
              Your workout log is protected by your Supabase account. This device stays signed in
              after the first login, so you only enter your password once.
            </Text>

            <Text style={[styles.inputLabel, { marginTop: 18 }]}>Email</Text>
            <TextInput
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError(null);
              }}
              placeholder="you@example.com"
              placeholderTextColor={C.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              keyboardType="email-address"
              inputMode="email"
              style={styles.input}
            />

            <Text style={[styles.inputLabel, { marginTop: 14 }]}>Password</Text>
            <TextInput
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError(null);
              }}
              placeholder="••••••••"
              placeholderTextColor={C.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              secureTextEntry
              onSubmitEditing={() => void submit()}
              style={styles.input}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <NeonButton
              label={busy ? 'Signing in…' : 'Sign in'}
              onPress={() => void submit()}
              disabled={busy}
              style={styles.submit}
            />
          </Card>

          <Text style={styles.footnote}>
            Single-user app — only this account can read or write your log. No password is stored
            on the device; only the renewable session is.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 22,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { alignItems: 'center', gap: 8 },
  wordmark: { fontFamily: F.display, fontSize: 40, fontWeight: '700', letterSpacing: 14 },
  card: { paddingVertical: 22 },
  lede: { fontSize: 13, color: C.textDim, lineHeight: 19, marginTop: 10 },
  inputLabel: {
    fontFamily: F.display,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: C.textFaint,
    marginBottom: 7,
  },
  input: {
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: C.text,
    fontSize: 16,
    outlineStyle: 'none',
  } as any,
  error: { fontSize: 12.5, color: C.pink, marginTop: 12, lineHeight: 18 },
  submit: { marginTop: 20 },
  footnote: {
    fontSize: 11.5,
    color: C.textFaint,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
