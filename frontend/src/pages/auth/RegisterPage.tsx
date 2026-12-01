import { Alert, Anchor, Button, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconLock, IconMail, IconPhone, IconUser } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';
import { passwordRule } from './ResetPasswordPage';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({
    initialValues: { fullName: '', email: '', phoneNumber: '', password: '', confirm: '' },
    validate: {
      fullName: (v) => (v.trim() ? null : 'Nhập họ và tên'),
      email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : 'Email không hợp lệ'),
      phoneNumber: (v) => (!v.trim() || /^[0-9+\s().-]{8,20}$/.test(v.trim()) ? null : 'Số điện thoại không hợp lệ'),
      password: passwordRule,
      confirm: (v, values) => (v === values.password ? null : 'Mật khẩu nhập lại không khớp'),
    },
  });

  async function submit(v: typeof form.values) {
    setBusy(true);
    setError(null);
    try {
      const email = v.email.trim();
      await publicPost('/api/auth/register', {
        fullName: v.fullName.trim(), email, password: v.password, phoneNumber: v.phoneNumber.trim() || null,
      });
      await login(email, v.password);
      navigate('/farms', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Tạo tài khoản" subtitle="Miễn phí. Tạo nông trại đầu tiên ngay sau khi đăng ký.">
      <form onSubmit={form.onSubmit(submit)}>
        <Stack>
          <TextInput label="Họ và tên" placeholder="Nguyễn Văn A" autoComplete="name" leftSection={<IconUser size={16} />}
            autoFocus {...form.getInputProps('fullName')} />
          <TextInput label="Email" placeholder="ban@nongtrai.vn" autoComplete="email" leftSection={<IconMail size={16} />}
            {...form.getInputProps('email')} />
          <TextInput label="Số điện thoại" description="Không bắt buộc" autoComplete="tel" leftSection={<IconPhone size={16} />}
            {...form.getInputProps('phoneNumber')} />
          <PasswordInput label="Mật khẩu" description="Ít nhất 8 ký tự, gồm cả chữ và số" autoComplete="new-password"
            leftSection={<IconLock size={16} />} {...form.getInputProps('password')} />
          <PasswordInput label="Nhập lại mật khẩu" autoComplete="new-password" leftSection={<IconLock size={16} />}
            {...form.getInputProps('confirm')} />
          {error && <Alert color="red" variant="light" icon={<IconAlertTriangle size={18} />}>{error}</Alert>}
          <Button type="submit" size="md" loading={busy} fullWidth>Đăng ký</Button>
          <Text ta="center" fz="sm" c="dimmed">
            Đã có tài khoản? <Anchor component={Link} to="/login" fz="sm">Đăng nhập</Anchor>
          </Text>
        </Stack>
      </form>
    </AuthLayout>
  );
}
