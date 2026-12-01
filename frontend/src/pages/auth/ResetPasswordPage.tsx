import { Alert, Anchor, Button, PasswordInput, Stack, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCircleCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';

export const passwordRule = (v: string) =>
  /^(?=.*[A-Za-z])(?=.*\d).{8,100}$/.test(v) ? null : 'Mật khẩu 8–100 ký tự, gồm cả chữ và số';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: { password: '', confirm: '' },
    validate: {
      password: passwordRule,
      confirm: (v, values) => (v === values.password ? null : 'Mật khẩu nhập lại không khớp'),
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

  if (!email || !token) {
    return (
      <AuthLayout title="Đường dẫn không hợp lệ">
        <Text c="dimmed">Đường dẫn đặt lại mật khẩu thiếu thông tin hoặc đã hỏng.</Text>
        <Anchor component={Link} to="/forgot-password" mt="md" display="block">Yêu cầu đường dẫn mới</Anchor>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Đặt lại mật khẩu" subtitle={`Tài khoản: ${email}`}>
      {done ? (
        <Stack>
          <Alert color="leaf" icon={<IconCircleCheck size={18} />} title="Thành công">Mật khẩu đã được đổi. Hãy đăng nhập bằng mật khẩu mới.</Alert>
          <Button component={Link} to="/login">Đăng nhập</Button>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(submit)}>
          <Stack>
            <PasswordInput label="Mật khẩu mới" autoComplete="new-password" autoFocus {...form.getInputProps('password')} />
            <PasswordInput label="Nhập lại mật khẩu" autoComplete="new-password" {...form.getInputProps('confirm')} />
            {error && <Text c="red" fz="sm">{error}</Text>}
            <Button type="submit" loading={busy} size="md">Đổi mật khẩu</Button>
          </Stack>
        </form>
      )}
    </AuthLayout>
  );
}
