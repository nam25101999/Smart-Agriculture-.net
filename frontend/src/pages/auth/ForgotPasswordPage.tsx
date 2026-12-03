import { Alert, Anchor, Button, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconMail, IconMailCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { useI18n } from '../../i18n/I18nContext';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: { email: '' },
    validate: { email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : t('auth.invalidEmail')) },
  });

  async function submit({ email }: { email: string }) {
    setBusy(true);
    setError(null);
    try {
      await publicPost('/api/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      {sent ? (
        <Stack>
          <Alert color="leaf" icon={<IconMailCheck size={18} />} title={t('auth.forgotSentTitle')}>
            {t('auth.forgotSentBody')}
          </Alert>
          <Button component={Link} to={`/reset-password?email=${encodeURIComponent(form.values.email.trim())}`} fullWidth size="md">
            {t('auth.enterOtp')}
          </Button>
          <Anchor component={Link} to="/login" ta="center">{t('auth.backToLogin')}</Anchor>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(submit)}>
          <Stack>
            <TextInput label={t('auth.email')} leftSection={<IconMail size={16} />} autoFocus {...form.getInputProps('email')} />
            {error && <Text c="red" fz="sm">{error}</Text>}
            <Button type="submit" loading={busy} fullWidth size="md">{t('auth.sendResetLink')}</Button>
            <Anchor component={Link} to="/login" ta="center" fz="sm">{t('auth.backToLogin')}</Anchor>
          </Stack>
        </form>
      )}
    </AuthLayout>
  );
}
