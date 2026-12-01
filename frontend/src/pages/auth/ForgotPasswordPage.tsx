import { Alert, Anchor, Button, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconMail, IconMailCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPost } from '../../api/client';
import { errorMessage } from '../../lib/notify';
import AuthLayout from './AuthLayout';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    initialValues: { email: '' },
    validate: { email: (v) => (/^\S+@\S+\.\S+$/.test(v.trim()) ? null : 'Email không hợp lệ') },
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
    <AuthLayout title="Quên mật khẩu" subtitle="Nhập email tài khoản, chúng tôi sẽ gửi đường dẫn đặt lại mật khẩu.">
      {sent ? (
        <Stack>
          <Alert color="leaf" icon={<IconMailCheck size={18} />} title="Đã gửi yêu cầu">
            Nếu email có trong hệ thống, bạn sẽ nhận được thư hướng dẫn trong vài phút. Hãy kiểm tra cả hộp thư rác.
          </Alert>
          <Anchor component={Link} to="/login" ta="center">Quay lại đăng nhập</Anchor>
        </Stack>
      ) : (
        <form onSubmit={form.onSubmit(submit)}>
          <Stack>
            <TextInput label="Email" leftSection={<IconMail size={16} />} autoFocus {...form.getInputProps('email')} />
            {error && <Text c="red" fz="sm">{error}</Text>}
            <Button type="submit" loading={busy} fullWidth size="md">Gửi đường dẫn đặt lại</Button>
            <Anchor component={Link} to="/login" ta="center" fz="sm">Quay lại đăng nhập</Anchor>
          </Stack>
        </form>
      )}
    </AuthLayout>
  );
}
