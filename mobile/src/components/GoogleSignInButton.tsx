import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import { Button, T } from './ui';
import { useI18n } from '../i18n';

export default function GoogleSignInButton({
  onCredential,
  onError,
  disabled,
}: {
  onCredential: (idToken: string) => Promise<void>;
  onError: (error: unknown) => void;
  disabled?: boolean;
}) {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const clientId = Platform.OS === 'android' ? androidClientId : Platform.OS === 'ios' ? iosClientId : webClientId;
  const { t } = useI18n();

  if (!clientId) {
    return (
      <>
        <Button title={t('auth.googleSignIn')} onPress={() => undefined} disabled />
        <T muted small style={{ textAlign: 'center' }}>{t('auth.googleSetupRequired')}</T>
      </>
    );
  }

  return (
    <ConfiguredGoogleSignInButton
      clientId={clientId}
      onCredential={onCredential}
      onError={onError}
      disabled={disabled}
    />
  );
}

function ConfiguredGoogleSignInButton({
  clientId,
  onCredential,
  onError,
  disabled,
}: {
  clientId: string;
  onCredential: (idToken: string) => Promise<void>;
  onError: (error: unknown) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const handledToken = useRef<string | null>(null);
  const discovery = AuthSession.useAutoDiscovery('https://accounts.google.com');
  const redirectUri = AuthSession.makeRedirectUri({ native: 'vn.smartfarm.app:/oauthredirect' });
  const [request, response, promptAsync] = AuthSession.useAuthRequest({
    clientId,
    responseType: AuthSession.ResponseType.Code,
    scopes: ['openid', 'profile', 'email'],
    redirectUri,
    usePKCE: true,
  }, discovery);

  useEffect(() => {
    if (response?.type === 'error') {
      onError(new Error(t('auth.googleFailed')));
      return;
    }
    if (response?.type !== 'success' || !request || !discovery) return;

    const code = response.params.code;
    if (!code || handledToken.current === code) return;
    handledToken.current = code;

    void AuthSession.exchangeCodeAsync({
      clientId,
      code,
      redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    }, discovery).then((tokens) => {
      if (!tokens.idToken) throw new Error(t('auth.googleTokenMissing'));
      return onCredential(tokens.idToken);
    }).catch(onError);
  }, [response, request, discovery, clientId, redirectUri, onCredential, onError, t]);

  return (
    <Button
      title={t('auth.googleSignIn')}
      onPress={() => { void promptAsync().catch(onError); }}
      disabled={!request || !!disabled}
    />
  );
}
