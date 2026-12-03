import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCircleCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import { getFormatLang } from '../../lib/format';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';

export const passwordRule = (v: string) =>
  /^(?=.*[A-Za-z])(?=.*\d).{8,100}$/.test(v)
    ? null
    : getFormatLang() === 'en'
      ? 'Password 8–100 characters, with both letters and numbers'
      : 'Mật khẩu 8–100 ký tự, gồm cả chữ và số';

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: { token, password: '', confirm: '' },
    validate: {
      token: (v) => (/^\d{6}$/.test(v) || /^[A-Za-z0-9_-]{20,128}$/.test(v) ? null : t('auth.invalidOtp')),
      password: passwordRule,
      confirm: (v, values) => (v === values.password ? null : t('auth.passwordMismatch')),
    },
  });

  async function submit(values: typeof form.values) {
    setBusy(true);
    setError(null);
    try {
      await publicPost('/api/auth/reset-password', { email, token, newPassword: values.password });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!email) {
    return (
      <AuthLayout title={t('auth.invalidLinkTitle')}>
        <Text c="dimmed">{t('auth.invalidLinkBody')}</Text>
        <Anchor component={Link} to="/forgot-password" mt="md" display="block">{t('auth.requestNewLink')}</Anchor>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.resetTitle')} subtitle={t('auth.resetAccount', { email })}>
      {done ? (
        <Stack>
          <Alert color="leaf" icon={<IconCircleCheck size={18} />} title={t('auth.resetSuccessTitle')}>{t('auth.resetSuccessBody')}</Alert>
          <Button component={Link} to="/login">{t('auth.loginBtn')}</Button>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(submit)}>
          <Stack>
            <TextInput label={t('auth.otpCode')} inputMode="numeric" maxLength={128} autoComplete="one-time-code" autoFocus {...form.getInputProps('token')} />
            <PasswordInput label={t('auth.newPassword')} autoComplete="new-password" {...form.getInputProps('password')} />
            <PasswordInput label={t('auth.confirmPassword')} autoComplete="new-password" {...form.getInputProps('confirm')} />
            {error && <Text c="red" fz="sm">{error}</Text>}
            <Button type="submit" loading={busy} size="md">{t('auth.changePasswordBtn')}</Button>
          </Stack>
        </form>
      )}
    </AuthLayout>
  );
}
