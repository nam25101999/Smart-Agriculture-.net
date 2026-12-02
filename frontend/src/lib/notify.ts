import { notifications } from '@mantine/notifications';
import { ApiError } from '../api/client';
import { getFormatLang } from './format';

export const errorMessage = (e: unknown) =>
  e instanceof ApiError || e instanceof Error
    ? e.message
    : getFormatLang() === 'en'
      ? 'Something went wrong, please try again'
      : 'Đã có lỗi xảy ra, vui lòng thử lại';

export const notifySuccess = (message: string, title?: string) =>
  notifications.show({ color: 'leaf', title, message, autoClose: 3500 });

export const notifyError = (e: unknown, title?: string) =>
  notifications.show({
    color: 'red',
    title: title ?? (getFormatLang() === 'en' ? 'Action failed' : 'Không thực hiện được'),
    message: errorMessage(e),
    autoClose: 6000,
  });
