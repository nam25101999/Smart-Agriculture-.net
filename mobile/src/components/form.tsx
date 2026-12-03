import type { ReactNode } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View,
  type KeyboardTypeOptions,
} from 'react-native';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { Button, T, Toggle } from './ui';

/** Hộp thoại form dùng chung: tiêu đề, nội dung cuộn được, nút Lưu / Hủy / Xóa. */
export function FormModal({ title, onClose, onSubmit, submitting, canSubmit = true, onDelete, children }: {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitting?: boolean;
  canSubmit?: boolean;
  onDelete?: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line }]}>
          <T bold style={{ fontSize: 17 }}>{title}</T>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingVertical: 4 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {onDelete && (
              <Pressable
                accessibilityRole="button"
                onPress={onDelete}
                disabled={submitting}
                style={({ pressed }) => [styles.deleteBtn, { borderColor: theme.bad, opacity: pressed ? 0.7 : 1 }]}
              >
                <T bold style={{ color: theme.bad }}>{t('common.delete')}</T>
              </Pressable>
            )}
            <View style={{ flex: 1 }}><Button title={t('common.cancel')} onPress={onClose} /></View>
            <View style={{ flex: 1 }}>
              <Button variant="primary" title={t('common.save')} disabled={submitting || !canSubmit} onPress={onSubmit} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Field({ label, value, onChange, keyboard, placeholder, multiline, hint, autoCapitalize }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: KeyboardTypeOptions;
  placeholder?: string;
  multiline?: boolean;
  hint?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <T small muted>{label}</T>
      <TextInput
        style={[styles.input, { borderColor: theme.line, color: theme.text, backgroundColor: theme.card2 }, multiline && { minHeight: 70, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
      />
      {hint ? <T muted style={{ fontSize: 12 }}>{hint}</T> : null}
    </View>
  );
}

/** Hai ô nhập nằm cạnh nhau, ví dụ min / max. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{Array.isArray(children) ? children.map((c, i) => <View key={i} style={{ flex: 1 }}>{c}</View>) : children}</View>;
}

export function ChipSelect<V extends string | number>({ label, options, value, onChange }: {
  label?: string;
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 4 }}>
      {label ? <T small muted>{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
              style={{
                paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1,
                borderColor: active ? theme.primary : theme.line,
                backgroundColor: active ? theme.primarySoft : theme.card2,
              }}
            >
              <T small bold={active}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Chọn nhiều giá trị (ví dụ các ngày trong tuần). */
export function MultiChipSelect<V extends string | number>({ label, options, values, onChange }: {
  label?: string;
  options: { value: V; label: string }[];
  values: V[];
  onChange: (v: V[]) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 4 }}>
      {label ? <T small muted>{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map((o) => {
          const active = values.includes(o.value);
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(active ? values.filter((v) => v !== o.value) : [...values, o.value])}
              style={{
                minWidth: 40, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1,
                borderColor: active ? theme.primary : theme.line,
                backgroundColor: active ? theme.primarySoft : theme.card2,
              }}
            >
              <T small bold={active}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function SwitchField({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <T style={{ flex: 1 }}>{label}</T>
      <Toggle value={value} onChange={onChange} />
    </View>
  );
}

/** Hỏi xác nhận trước khi xóa. Alert có nút bấm không chạy trên web, nên web dùng window.confirm. */
export function confirmDelete(title: string, message: string, deleteLabel: string, cancelLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: deleteLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Thông báo ngắn, chạy được cả trên web. */
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') { globalThis.alert?.(message ? `${title}\n\n${message}` : title); return; }
  Alert.alert(title, message);
}

/** Đọc số từ ô nhập; chấp nhận dấu phẩy thập phân. Ô trống hoặc sai định dạng trả về null. */
export function parseNum(s: string): number | null {
  const v = s.trim().replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export const numStr = (n?: number | null) => (n == null ? '' : String(n));

/** Ngày dạng YYYY-MM-DD (theo giờ máy) để hiển thị trong ô nhập. */
export function toDateInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Ô nhập YYYY-MM-DD → chuỗi ISO (giữa trưa giờ máy, tránh lệch ngày khi đổi sang UTC). Sai định dạng trả về null. */
export function fromDateInput(s: string): string | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  return Number.isNaN(d.getTime()) || d.getMonth() !== Number(m[2]) - 1 ? null : d.toISOString();
}

export const isTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s.trim());

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 18 },
  sheet: { borderWidth: 1, borderRadius: 16, padding: 18, gap: 12, maxHeight: '90%' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  deleteBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
});
