import { Alert, Anchor, Button, Group, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconLock, IconMail } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : 'Email không hợp lệ'),
      password: (v) => (v ? null : 'Nhập mật khẩu'),
    },
  });

  async function submit(values: typeof form.values) {
    setBusy(true);
    setError(null);
    try {
      await login(values.email.trim(), values.password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Đăng nhập" subtitle="Chào mừng trở lại! Đăng nhập để quản lý nông trại.">
      <form onSubmit={form.onSubmit(submit)}>
        <Stack>
          <TextInput label="Email" placeholder="ban@nongtrai.vn" autoComplete="username" leftSection={<IconMail size={16} />}
            autoFocus {...form.getInputProps('email')} />
          <PasswordInput label="Mật khẩu" autoComplete="current-password" leftSection={<IconLock size={16} />} {...form.getInputProps('password')} />
          <Group justify="flex-end" mt={-6}>
            <Anchor component={Link} to="/forgot-password" fz="sm">Quên mật khẩu?</Anchor>
          </Group>
          {error && <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />}>{error}</Alert>}
          <Button type="submit" size="md" loading={busy} fullWidth>Đăng nhập</Button>
          <Text ta="center" fz="sm" c="dimmed">
            Chưa có tài khoản? <Anchor component={Link} to="/register" fz="sm">Đăng ký miễn phí</Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  );
}
