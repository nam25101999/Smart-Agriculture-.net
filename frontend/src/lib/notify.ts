import { notifications } from '@mantine/notifications';
import { ApiError } from '../api/client';

export const errorMessage = (e: unknown) =>
  e instanceof ApiError || e instanceof Error ? e.message : 'Đã có lỗi xảy ra, vui lòng thử lại';

export const notifySuccess = (message: string, title?: string) =>
  notifications.show({ color: 'leaf', title, message, autoClose: 3500 });

export const notifyError = (e: unknown, title = 'Không thực hiện được') =>
  notifications.show({ color: 'red', title, message: errorMessage(e), autoClose: 6000 });
