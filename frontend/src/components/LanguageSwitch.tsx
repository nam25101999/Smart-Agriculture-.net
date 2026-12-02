import { SegmentedControl, Tooltip } from '@mantine/core';
import { useI18n, type Lang } from '../i18n/I18nContext';

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <Tooltip label={t('nav.switchLang')}>
      <SegmentedControl
        size="xs"
        value={lang}
        onChange={(v) => setLang(v as Lang)}
        data={[
          { value: 'vi', label: 'VI' },
          { value: 'en', label: 'EN' },
        ]}
        aria-label={t('nav.switchLang')}
      />
    </Tooltip>
  );
}
