import {
  Accordion, ActionIcon, Anchor, Badge, Box, Burger, Button, Card, Container, Drawer, Group, List, Paper, Progress,
  SimpleGrid, Stack, Text, ThemeIcon, Title, useComputedColorScheme, useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useWindowScroll } from '@mantine/hooks';
import {
  IconAlertTriangle, IconArrowRight, IconBell, IconBrandAndroid, IconBrandApple, IconBrandTelegram, IconChartBar,
  IconCheck, IconCloudRain, IconCode, IconCpu, IconDeviceMobile, IconDroplet, IconFileSpreadsheet, IconHistory,
  IconMail, IconMoon, IconPhoto, IconPlant2, IconQrcode, IconRobot, IconSeeding, IconShieldLock, IconSun,
  IconTemperature, IconToggleRight, IconUsers, IconWifi,
} from '@tabler/icons-react';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Logo } from '../../components/AppLayout';
import { LanguageSwitch } from '../../components/LanguageSwitch';
import { useI18n } from '../../i18n/I18nContext';
import classes from './Landing.module.css';

export default function LandingPage() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const [opened, { toggle, close }] = useDisclosure();
  const [scroll] = useWindowScroll();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  const nav = [
    { href: '#tinh-nang', label: t('landing.navFeatures') },
    { href: '#cach-hoat-dong', label: t('landing.navHow') },
    { href: '#truy-xuat', label: t('landing.navTrace') },
    { href: '#di-dong', label: t('landing.navMobile') },
    { href: '#hoi-dap', label: t('landing.navFaq') },
  ];

  const faqs = [
    { q: t('landing.faq1Q'), a: t('landing.faq1A') },
    { q: t('landing.faq2Q'), a: t('landing.faq2A') },
    { q: t('landing.faq3Q'), a: t('landing.faq3A') },
    { q: t('landing.faq4Q'), a: t('landing.faq4A') },
    { q: t('landing.faq5Q'), a: t('landing.faq5A') },
    { q: t('landing.faq6Q'), a: t('landing.faq6A') },
  ];

  useEffect(() => { document.title = t('landing.docTitle'); }, [t]);

  const primaryCta = user
    ? <Button component={Link} to="/" rightSection={<IconArrowRight size={16} />}>{t('landing.enterApp')}</Button>
    : <Button component={Link} to="/register">{t('landing.tryFree')}</Button>;

  return (
    <Box className={classes.page}>
      {/* ---------- Thanh điều hướng ---------- */}
      <Box component="header" className={classes.header} data-scrolled={scroll.y > 8 || undefined}>
        <Container size="lg" h={64}>
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Anchor href="#" underline="never" c="inherit"><Logo compact /></Anchor>
            <Group gap={28} visibleFrom="md">
              {nav.map((n) => <Anchor key={n.href} href={n.href} c="dimmed" fz="sm" fw={500} className={classes.navLink}>{n.label}</Anchor>)}
            </Group>
            <Group gap="xs" wrap="nowrap">
              <LanguageSwitch />
              <ActionIcon variant="default" size="lg" radius="md" aria-label={t('nav.toggleTheme')}
                onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
                {scheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
              </ActionIcon>
              {!user && <Button component={Link} to="/login" variant="default" visibleFrom="xs">{t('auth.loginBtn')}</Button>}
              <Box visibleFrom="xs">{primaryCta}</Box>
              <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label={t('nav.openMenu')} />
            </Group>
          </Group>
        </Container>
      </Box>
      <Drawer opened={opened} onClose={close} position="right" size="80%" title={<Logo compact />} hiddenFrom="md">
        <Stack>
          {nav.map((n) => <Anchor key={n.href} href={n.href} onClick={close} c="inherit" fw={500} fz="lg">{n.label}</Anchor>)}
          <Group justify="space-between" pt="xs">
            <Text fz="sm" c="dimmed">{t('nav.switchLang')}</Text>
            <LanguageSwitch />
          </Group>
          {!user && <Button component={Link} to="/login" variant="default" fullWidth>{t('auth.loginBtn')}</Button>}
          <Box>{primaryCta}</Box>
        </Stack>
      </Drawer>

      {/* ---------- Hero ---------- */}
      <Box className={classes.hero}>
        <Box className={classes.heroGrid} aria-hidden />
        <Box className={`${classes.auroraOrb} ${classes.orb1}`} aria-hidden />
        <Box className={`${classes.auroraOrb} ${classes.orb2}`} aria-hidden />
        <Box className={`${classes.auroraOrb} ${classes.orb3}`} aria-hidden />
        <Box className={classes.particles} aria-hidden>
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              className={classes.particle}
              style={{ left: p.left, '--dur': p.dur, '--delay': p.delay, '--drift': p.drift } as CSSProperties}
            />
          ))}
        </Box>
        <Container size="lg" py={{ base: 48, md: 88 }}>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 40, md: 56 }} style={{ alignItems: 'center' }}>
            <Stack gap="lg">
              <Badge size="lg" variant="light" leftSection={<IconPlant2 size={14} />} w="fit-content" className={classes.heroBadge}>
                {t('landing.badge')}
              </Badge>
              <Title className={classes.heroTitle}>
                {t('landing.heroPrefix')} <span className={classes.highlight}>{t('landing.heroHighlight')}</span>{t('landing.heroSuffix') ? ` ${t('landing.heroSuffix')}` : ''}
              </Title>
              <Text fz={{ base: 'md', sm: 'lg' }} c="dimmed" maw={540}>
                {t('landing.heroDesc')}
              </Text>
              <Group gap="sm">
                {user
                  ? <Button size="lg" component={Link} to="/" rightSection={<IconArrowRight size={18} />} className={classes.glowBtn}>{t('landing.enterApp')}</Button>
                  : <Button size="lg" component={Link} to="/register" rightSection={<IconArrowRight size={18} />} className={classes.glowBtn}>{t('landing.startFree')}</Button>}
                <Button size="lg" variant="default" component="a" href="#cach-hoat-dong">{t('landing.seeHow')}</Button>
              </Group>
              <Group gap="lg" c="dimmed" fz="sm">
                <Check>{t('landing.check1')}</Check>
                <Check>{t('landing.check2')}</Check>
                <Check>{t('landing.check3')}</Check>
              </Group>
            </Stack>
            <LiveDemo />
          </SimpleGrid>
        </Container>
      </Box>

      {/* ---------- Dải con số ---------- */}
      <Container size="lg" mt={{ base: -8, md: -24 }} pos="relative">
        <Paper withBorder shadow="sm" p={{ base: 'md', sm: 'xl' }} className={classes.statsCard}>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="lg">
            <Stat value="24/7" label={t('landing.stat1')} />
            <Stat value="6" label={t('landing.stat2')} />
            <Stat value={t('landing.stat3Value')} label={t('landing.stat3')} />
            <Stat value={t('landing.stat4Value')} label={t('landing.stat4')} />
          </SimpleGrid>
        </Paper>
      </Container>

      {/* ---------- Tính năng ---------- */}
      <Section id="tinh-nang" eyebrow={t('landing.navFeatures')} title={t('landing.featuresTitle')}
        description={t('landing.featuresDesc')}>
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
          <Feature delay={0} icon={<IconWifi />} color="blue" title={t('landing.f1Title')} text={t('landing.f1Desc')} />
          <Feature delay={60} icon={<IconToggleRight />} color="yellow" title={t('landing.f2Title')} text={t('landing.f2Desc')} />
          <Feature delay={120} icon={<IconCloudRain />} color="cyan" title={t('landing.f3Title')} text={t('landing.f3Desc')} />
          <Feature delay={180} icon={<IconRobot />} color="grape" title={t('landing.f4Title')} text={t('landing.f4Desc')} />
          <Feature delay={240} icon={<IconSeeding />} title={t('landing.f5Title')} text={t('landing.f5Desc')} />
          <Feature delay={300} icon={<IconQrcode />} color="teal" title={t('landing.f6Title')} text={t('landing.f6Desc')} />
          <Feature delay={360} icon={<IconChartBar />} color="indigo" title={t('landing.f7Title')} text={t('landing.f7Desc')} />
          <Feature delay={420} icon={<IconBell />} color="red" title={t('landing.f8Title')} text={t('landing.f8Desc')} />
          <Feature delay={480} icon={<IconShieldLock />} color="orange" title={t('landing.f9Title')} text={t('landing.f9Desc')} />
        </SimpleGrid>
      </Section>

      {/* ---------- Cách hoạt động ---------- */}
      <Box className={classes.band}>
        <Section id="cach-hoat-dong" eyebrow={t('landing.navHow')} title={t('landing.howTitle')}
          description={t('landing.howDesc')}>
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
            <Step delay={0} n="01" title={t('landing.step1Title')} icon={<IconCpu />}
              items={[t('landing.step1a'), t('landing.step1b'), t('landing.step1c')]} />
            <Step delay={110} n="02" title={t('landing.step2Title')} icon={<IconChartBar />}
              items={[t('landing.step2a'), t('landing.step2b'), t('landing.step2c')]} />
            <Step delay={220} n="03" title={t('landing.step3Title')} icon={<IconDroplet />}
              items={[t('landing.step3a'), t('landing.step3b'), t('landing.step3c')]} />
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Tưới theo thời tiết ---------- */}
      <Section>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 32, md: 64 }} style={{ alignItems: 'center' }}>
          <Stack gap="md">
            <Eyebrow>{t('landing.smartWaterEyebrow')}</Eyebrow>
            <Title order={2} className={classes.sectionTitle}>{t('landing.smartWaterTitle')}</Title>
            <Text c="dimmed" fz="lg">
              {t('landing.smartWaterDesc')}
            </Text>
            <List spacing="sm" icon={<ThemeIcon size={22} radius="xl" variant="light"><IconCheck size={14} /></ThemeIcon>}>
              <List.Item>{t('landing.smartWater1')}</List.Item>
              <List.Item>{t('landing.smartWater2')}</List.Item>
              <List.Item>{t('landing.smartWater3')}</List.Item>
            </List>
          </Stack>
          <WeatherMock />
        </SimpleGrid>
      </Section>

      {/* ---------- Truy xuất ---------- */}
      <Box className={classes.band}>
        <Section id="truy-xuat">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 32, md: 64 }} style={{ alignItems: 'center' }}>
            <TraceMock />
            <Stack gap="md">
              <Eyebrow>{t('landing.traceEyebrow')}</Eyebrow>
              <Title order={2} className={classes.sectionTitle}>{t('landing.traceTitle')}</Title>
              <Text c="dimmed" fz="lg">
                {t('landing.traceDesc')}
              </Text>
              <List spacing="sm" icon={<ThemeIcon size={22} radius="xl" variant="light"><IconCheck size={14} /></ThemeIcon>}>
                <List.Item>{t('landing.trace1')}</List.Item>
                <List.Item>{t('landing.trace2')}</List.Item>
                <List.Item>{t('landing.trace3')}</List.Item>
              </List>
            </Stack>
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Di động ---------- */}
      <Section id="di-dong">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 32, md: 64 }} style={{ alignItems: 'center' }}>
          <Stack gap="md">
            <Eyebrow>{t('landing.mobileEyebrow')}</Eyebrow>
            <Title order={2} className={classes.sectionTitle}>{t('landing.mobileTitle')}</Title>
            <Text c="dimmed" fz="lg">
              {t('landing.mobileDesc')}
            </Text>
            <SimpleGrid cols={2} spacing="sm">
              <MiniFeature icon={<IconTemperature size={18} />} text={t('landing.mob1')} />
              <MiniFeature icon={<IconToggleRight size={18} />} text={t('landing.mob2')} />
              <MiniFeature icon={<IconAlertTriangle size={18} />} text={t('landing.mob3')} />
              <MiniFeature icon={<IconPhoto size={18} />} text={t('landing.mob4')} />
            </SimpleGrid>
            <Group gap="sm" mt="xs">
              <Badge size="xl" variant="default" leftSection={<IconBrandApple size={16} />}>iOS</Badge>
              <Badge size="xl" variant="default" leftSection={<IconBrandAndroid size={16} />}>Android</Badge>
              <Badge size="xl" variant="default" leftSection={<IconDeviceMobile size={16} />}>{t('landing.mobWeb')}</Badge>
            </Group>
          </Stack>
          <PhoneMock />
        </SimpleGrid>
      </Section>

      {/* ---------- Nhà phát triển ---------- */}
      <Box className={classes.dark}>
        <Section eyebrow={t('landing.devEyebrow')} title={t('landing.devTitle')} dark
          description={t('landing.devDesc')}>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <Paper p="lg" className={classes.code}>
              <Group justify="space-between" mb="xs">
                <Group gap={6}>
                  <Box w={9} h={9} bg="#ef4444" style={{ borderRadius: '50%' }} />
                  <Box w={9} h={9} bg="#eab308" style={{ borderRadius: '50%' }} />
                  <Box w={9} h={9} bg="#22c55e" style={{ borderRadius: '50%' }} />
                  <Text fz="xs" c="gray.5" ml={4}>{t('landing.devCodeCaption')}</Text>
                </Group>
                <Badge size="xs" color="teal" variant="dot">TLS 1.3</Badge>
              </Group>
              <pre>{lang === 'en' ? `POST /api/device-gateway/telemetry
X-Device-Code: ESP32-GREENHOUSE-01
X-Device-Key: ••••••••

{ "temperature": 31.4, "humidity": 72,
  "soilMoisture": 38, "soilPh": 6.4 }

→ 200 · rule "Dry soil" triggered: Pump 1 ON · 15m` : `POST /api/device-gateway/telemetry
X-Device-Code: ESP32-NHA-MANG-01
X-Device-Key: ••••••••

{ "temperature": 31.4, "humidity": 72,
  "soilMoisture": 38, "soilPh": 6.4 }

→ 200 · luật “Đất khô” kích hoạt: bật Bơm 1 · 15 phút`}</pre>
            </Paper>
            <Stack gap="md">
              <DevItem icon={<IconCode size={20} />} title={t('landing.dev1Title')} text={t('landing.dev1Desc')} />
              <DevItem icon={<IconWifi size={20} />} title={t('landing.dev2Title')} text={t('landing.dev2Desc')} />
              <DevItem icon={<IconCpu size={20} />} title={t('landing.dev3Title')} text={t('landing.dev3Desc')} />
              <DevItem icon={<IconFileSpreadsheet size={20} />} title={t('landing.dev4Title')} text={t('landing.dev4Desc')} />
            </Stack>
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Hỏi đáp ---------- */}
      <Section id="hoi-dap" eyebrow={t('landing.faqEyebrow')} title={t('landing.faqTitle')}>
        <Accordion variant="separated" radius="lg" maw={820} mx="auto" chevronPosition="right">
          {faqs.map((f, i) => (
            <Accordion.Item key={i} value={`faq-${i}`}>
              <Accordion.Control><Text fw={600}>{f.q}</Text></Accordion.Control>
              <Accordion.Panel><Text c="dimmed">{f.a}</Text></Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      </Section>

      {/* ---------- Kêu gọi hành động ---------- */}
      <Container size="lg" pb={{ base: 48, md: 80 }}>
        <Paper className={classes.cta} p={{ base: 32, md: 56 }}>
          <Stack align="center" gap="md" ta="center">
            <Text fz="sm" fw={700} tt="uppercase" opacity={0.85} style={{ letterSpacing: 1.5 }}>{t('landing.ctaEyebrow')}</Text>
            <Title order={2} fz={{ base: 28, md: 40 }} c="white">{t('landing.ctaTitle')}</Title>
            <Text c="white" opacity={0.9} maw={560}>
              {t('landing.ctaDesc')}
            </Text>
            <Group gap="sm" mt="sm" justify="center">
              {user
                ? <Button size="lg" color="white" c="leaf.8" component={Link} to="/" rightSection={<IconArrowRight size={18} />}>{t('landing.enterApp')}</Button>
                : <>
                    <Button size="lg" color="white" c="leaf.8" component={Link} to="/register" rightSection={<IconArrowRight size={18} />}>{t('auth.registerFree')}</Button>
                    <Button size="lg" variant="outline" color="white" component={Link} to="/login">{t('auth.loginBtn')}</Button>
                  </>}
            </Group>
          </Stack>
        </Paper>
      </Container>

      {/* ---------- Chân trang ---------- */}
      <Box component="footer" className={classes.footer}>
        <Container size="lg" py={40}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="xl">
            <Stack gap="sm">
              <Logo />
              <Text c="dimmed" fz="sm">{t('landing.footerDesc')}</Text>
            </Stack>
            <FooterCol title={t('landing.footerProduct')} links={[
              ['#tinh-nang', t('landing.navFeatures')],
              ['#cach-hoat-dong', t('landing.navHow')],
              ['#truy-xuat', t('landing.navTrace')],
              ['#di-dong', t('landing.navMobile')],
            ]} />
            <FooterCol title={t('landing.footerAccount')} links={user
              ? [['/', t('landing.enterApp')], ['/profile', t('nav.profile')]]
              : [['/login', t('auth.loginBtn')], ['/register', t('auth.registerBtn')], ['/forgot-password', t('auth.forgotTitle')]]} router />
            <Stack gap={8}>
              <Text fw={700} fz="sm">{t('landing.footerConnect')}</Text>
              <Group gap={8} c="dimmed" fz="sm"><IconMail size={16} /> {t('landing.footerEmail')}</Group>
              <Group gap={8} c="dimmed" fz="sm"><IconBrandTelegram size={16} /> {t('landing.footerTelegram')}</Group>
              <Group gap={8} c="dimmed" fz="sm"><IconUsers size={16} /> {t('landing.footerUsers')}</Group>
            </Stack>
          </SimpleGrid>
          <Text c="dimmed" fz="xs" mt={32}>{t('landing.footerCopyright', { year: new Date().getFullYear() })}</Text>
        </Container>
      </Box>
    </Box>
  );
}

/* ================= Thành phần phụ ================= */

const PARTICLES = [
  { left: '8%', dur: '11s', delay: '0s', drift: '18px' },
  { left: '16%', dur: '9s', delay: '1.8s', drift: '-22px' },
  { left: '25%', dur: '13s', delay: '3.2s', drift: '28px' },
  { left: '34%', dur: '10s', delay: '0.6s', drift: '-14px' },
  { left: '43%', dur: '12s', delay: '4.1s', drift: '20px' },
  { left: '54%', dur: '9.5s', delay: '2.4s', drift: '-26px' },
  { left: '63%', dur: '14s', delay: '1.1s', drift: '30px' },
  { left: '72%', dur: '10.5s', delay: '3.8s', drift: '-18px' },
  { left: '81%', dur: '11.5s', delay: '0.9s', drift: '22px' },
  { left: '91%', dur: '9.2s', delay: '2.9s', drift: '-24px' },
  { left: '49%', dur: '12.5s', delay: '5.2s', drift: '16px' },
  { left: '68%', dur: '11s', delay: '6s', drift: '-20px' },
];

function trackSpotlight(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  return (
    <Box
      ref={ref}
      className={classes.reveal}
      data-visible={visible ? 'true' : 'false'}
      style={{ '--reveal-delay': `${delay}ms`, height: '100%' } as CSSProperties}
    >
      {children}
    </Box>
  );
}

function Check({ children }: { children: ReactNode }) {
  return <Group gap={6} wrap="nowrap"><IconCheck size={16} color="var(--mantine-color-leaf-6)" />{children}</Group>;
}

function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return <Text fz="sm" fw={700} tt="uppercase" c={dark ? 'leaf.3' : 'leaf.7'} style={{ letterSpacing: 1.5 }}>{children}</Text>;
}

function Section({ id, eyebrow, title, description, children, dark }: {
  id?: string; eyebrow?: string; title?: string; description?: string; children: ReactNode; dark?: boolean;
}) {
  return (
    <Container id={id} size="lg" py={{ base: 56, md: 96 }} className={classes.section}>
      {title && (
        <Stack gap="sm" align="center" ta="center" mb={{ base: 32, md: 56 }} maw={720} mx="auto">
          {eyebrow && <Eyebrow dark={dark}>{eyebrow}</Eyebrow>}
          <Title order={2} className={classes.sectionTitle} c={dark ? 'white' : undefined}>{title}</Title>
          {description && <Text fz="lg" c={dark ? 'gray.4' : 'dimmed'}>{description}</Text>}
        </Stack>
      )}
      {children}
    </Container>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Stack gap={2} ta="center">
      <Text fz={{ base: 24, sm: 32 }} fw={800} c="leaf.7" className="tabular">{value}</Text>
      <Text fz="sm" c="dimmed">{label}</Text>
    </Stack>
  );
}

function Feature({ icon, title, text, color = 'leaf', delay = 0 }: { icon: ReactNode; title: string; text: string; color?: string; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <Card className={classes.feature} onMouseMove={trackSpotlight}>
        <ThemeIcon size={46} radius="md" variant="light" color={color} mb="md">{icon}</ThemeIcon>
        <Text fw={700} fz="lg" mb={6}>{title}</Text>
        <Text c="dimmed" fz="sm" lh={1.6}>{text}</Text>
      </Card>
    </Reveal>
  );
}

function Step({ n, title, icon, items, delay = 0 }: { n: string; title: string; icon: ReactNode; items: string[]; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <Card className={classes.step} onMouseMove={trackSpotlight}>
        <Group justify="space-between" mb="md">
          <ThemeIcon size={46} radius="md" variant="gradient" gradient={{ from: 'leaf.6', to: 'teal.6', deg: 135 }}>{icon}</ThemeIcon>
          <Text fz={40} fw={800} c="leaf.2" lh={1} className={classes.stepNo}>{n}</Text>
        </Group>
        <Text fw={700} fz="xl" mb="sm">{title}</Text>
        <List spacing={8} fz="sm" c="dimmed" icon={<IconCheck size={15} color="var(--mantine-color-leaf-6)" />} center>
          {items.map((i) => <List.Item key={i}>{i}</List.Item>)}
        </List>
      </Card>
    </Reveal>
  );
}

function MiniFeature({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <Group gap="xs" wrap="nowrap">
      <ThemeIcon variant="light" radius="md" size={34}>{icon}</ThemeIcon>
      <Text fw={600} fz="sm">{text}</Text>
    </Group>
  );
}

function DevItem({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <Group gap="md" wrap="nowrap" align="flex-start">
      <ThemeIcon size={40} radius="md" color="leaf" variant="light">{icon}</ThemeIcon>
      <div>
        <Text fw={700} c="white">{title}</Text>
        <Text fz="sm" c="gray.4">{text}</Text>
      </div>
    </Group>
  );
}

function FooterCol({ title, links, router }: { title: string; links: [string, string][]; router?: boolean }) {
  return (
    <Stack gap={8}>
      <Text fw={700} fz="sm">{title}</Text>
      {links.map(([href, label]) => router
        ? <Anchor key={href} component={Link} to={href} c="dimmed" fz="sm">{label}</Anchor>
        : <Anchor key={href} href={href} c="dimmed" fz="sm">{label}</Anchor>)}
    </Stack>
  );
}

/* ================= Minh hoạ ================= */

function LiveDemo() {
  const { lang } = useI18n();
  const demoSteps = lang === 'en' ? [
    { label: 'Receive telemetry from sensor node', detail: 'Greenhouse 2 · soil moisture 34%', time: '0.2s' },
    { label: 'Compare against crop thresholds', detail: 'Melon needs 45–70% → too dry', time: '0.3s' },
    { label: 'Check 24h weather forecast', detail: 'Forecast rain 0.4 mm · proceed', time: '0.6s' },
    { label: 'Rule “Dry soil” triggered', detail: 'Turn on Pump 1 for 15 minutes', time: '0.8s' },
    { label: 'Notify manager on mobile', detail: 'Push app + Telegram alert', time: '0.9s' },
    { label: 'Record irrigation log', detail: 'Source: automation · 150 liters', time: '1.0s' },
  ] : [
    { label: 'Nhận số đo từ trạm cảm biến', detail: 'Nhà màng 2 · độ ẩm đất 34%', time: '0,2s' },
    { label: 'So với ngưỡng của cây trồng', detail: 'Dưa lưới cần 45–70% → đang khô', time: '0,3s' },
    { label: 'Kiểm tra thời tiết 24 giờ tới', detail: 'Mưa dự báo 0,4 mm · không hoãn', time: '0,6s' },
    { label: 'Luật “Đất khô” kích hoạt', detail: 'Bật Bơm 1 trong 15 phút', time: '0,8s' },
    { label: 'Báo về điện thoại', detail: 'Gửi app + Telegram cho quản lý', time: '0,9s' },
    { label: 'Ghi nhật ký tưới', detail: 'Nguồn: tự động · 150 lít', time: '1,0s' },
  ];
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setStep(demoSteps.length); return; }
    const timer = setInterval(() => setStep((s) => (s >= demoSteps.length + 2 ? 0 : s + 1)), 900);
    return () => clearInterval(timer);
  }, [demoSteps.length]);
  const done = Math.min(step, demoSteps.length);
  return (
    <Box className={classes.demoWrap}>
      <Paper withBorder shadow="xl" p={{ base: 'md', sm: 'lg' }} className={classes.demo}>
        <Box className={classes.scanBeam} aria-hidden />
        <Group justify="space-between" mb="md" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <ThemeIcon size={30} radius="md" variant="light"><IconPlant2 size={18} /></ThemeIcon>
            <div>
              <Text fw={700} fz="sm">{lang === 'en' ? 'Greenhouse 2 · Honeydew Melon' : 'Nhà màng 2 · Dưa lưới'}</Text>
              <Text fz="xs" c="dimmed">{lang === 'en' ? 'Season DL-2026-03 · day 41/75' : 'Vụ DL-2026-03 · ngày 41/75'}</Text>
            </div>
          </Group>
          <Badge color="red" variant="dot">{lang === 'en' ? 'live' : 'trực tiếp'}</Badge>
        </Group>
        <SimpleGrid cols={3} spacing="xs" mb="md">
          <Metric label={lang === 'en' ? 'Temp' : 'Nhiệt độ'} value={lang === 'en' ? '31.4°C' : '31,4°C'} />
          <Metric label={lang === 'en' ? 'Humidity' : 'Độ ẩm'} value="72%" />
          <Metric label={lang === 'en' ? 'Soil moist' : 'Ẩm đất'} value={done >= 4 ? '↑ 38%' : '34%'} warn={done < 4} />
        </SimpleGrid>
        <Stack gap={6}>
          {demoSteps.map((s, i) => {
            const state = i < done ? 'done' : i === done ? 'active' : 'idle';
            return (
              <Group key={s.label} gap="sm" wrap="nowrap" className={classes.demoRow} data-state={state}>
                <ThemeIcon size={22} radius="xl" variant={state === 'done' ? 'filled' : 'light'} color={state === 'idle' ? 'gray' : 'leaf'}>
                  {state === 'done' ? <IconCheck size={13} /> : <Box className={state === 'active' ? classes.pulse : undefined} w={7} h={7} bg="currentColor" style={{ borderRadius: 9 }} />}
                </ThemeIcon>
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Text fz="sm" fw={600} truncate>{s.label}</Text>
                  <Text fz="xs" c="dimmed" truncate>{s.detail}</Text>
                </Box>
                <Text fz="xs" c="dimmed" className="tabular">{state === 'done' ? s.time : '·'}</Text>
              </Group>
            );
          })}
        </Stack>
      </Paper>
    </Box>
  );
}

function Metric({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Paper withBorder p="xs" radius="md" ta="center">
      <Text fz={11} c="dimmed">{label}</Text>
      <Text fw={700} c={warn ? 'orange.7' : undefined} className="tabular">{value}</Text>
    </Paper>
  );
}

function WeatherMock() {
  const { lang } = useI18n();
  const forecast = lang === 'en' ? [
    { d: 'Mon', icon: '☀️', rain: 0, t: '24–33°' },
    { d: 'Tue', icon: '⛅', rain: 1, t: '24–32°' },
    { d: 'Wed', icon: '🌧️', rain: 18, t: '23–28°' },
    { d: 'Thu', icon: '🌦️', rain: 6, t: '23–30°' },
    { d: 'Fri', icon: '☀️', rain: 0, t: '24–33°' },
  ] : [
    { d: 'T2', icon: '☀️', rain: 0, t: '24–33°' },
    { d: 'T3', icon: '⛅', rain: 1, t: '24–32°' },
    { d: 'T4', icon: '🌧️', rain: 18, t: '23–28°' },
    { d: 'T5', icon: '🌦️', rain: 6, t: '23–30°' },
    { d: 'T6', icon: '☀️', rain: 0, t: '24–33°' },
  ];
  return (
    <Paper withBorder shadow="md" p="lg" className={classes.glassMock}>
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={700}>{lang === 'en' ? 'On-farm weather' : 'Thời tiết tại vườn'}</Text>
          <Text fz="xs" c="dimmed">{lang === 'en' ? 'Duc Trong Farm · Lam Dong' : 'Nông trại Đức Trọng · Lâm Đồng'}</Text>
        </div>
        <Text fz={32} fw={800} className="tabular">29°</Text>
      </Group>
      <SimpleGrid cols={5} spacing={6}>
        {forecast.map((f) => (
          <Paper key={f.d} p={8} radius="md" ta="center" bg={f.rain > 10 ? 'var(--mantine-color-blue-light)' : undefined} withBorder>
            <Text fz="xs" fw={600}>{f.d}</Text>
            <Text fz={22}>{f.icon}</Text>
            <Text fz={11} c="dimmed">{f.t}</Text>
            <Text fz={11} c="blue" fw={600}>{f.rain} mm</Text>
          </Paper>
        ))}
      </SimpleGrid>
      <Stack gap="xs" mt="md">
        <ScheduleRow title={lang === 'en' ? 'Morning · 06:00' : 'Tưới sáng · 06:00'} status={lang === 'en' ? 'Completed · 20m' : 'Đã tưới · 20 phút'} color="leaf" />
        <ScheduleRow title={lang === 'en' ? 'Morning · Wed' : 'Tưới sáng · T4'} status={lang === 'en' ? 'Postponed · 18 mm rain' : 'Hoãn · dự báo mưa 18 mm'} color="blue" />
        <ScheduleRow title={lang === 'en' ? 'Afternoon · 17:00' : 'Tưới chiều · 17:00'} status={lang === 'en' ? 'Skipped · soil 68%' : 'Bỏ qua · ẩm đất 68%'} color="gray" />
      </Stack>
    </Paper>
  );
}

function ScheduleRow({ title, status, color }: { title: string; status: string; color: string }) {
  return (
    <Group justify="space-between" wrap="nowrap" p="xs" style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10 }}>
      <Group gap="xs" wrap="nowrap"><IconDroplet size={16} color="var(--mantine-color-blue-6)" /><Text fz="sm" fw={600}>{title}</Text></Group>
      <Badge color={color}>{status}</Badge>
    </Group>
  );
}

function TraceMock() {
  const { lang } = useI18n();
  const trace = lang === 'en'
    ? ['Sowing', 'Basal fertilizing', 'Top dressing ×3', 'Bio spraying', 'Harvest']
    : ['Gieo hạt', 'Bón lót', 'Bón thúc ×3', 'Phun sinh học', 'Thu hoạch'];
  return (
    <Paper withBorder shadow="md" p="lg" className={classes.glassMock}>
      <Group justify="space-between" align="flex-start" wrap="nowrap" mb="md">
        <div>
          <Text fz="xs" c="dimmed">{lang === 'en' ? 'Harvest batch' : 'Lô thu hoạch'}</Text>
          <Text fw={800} fz="lg">{lang === 'en' ? 'DL-2026-03 · Honeydew Melon' : 'DL-2026-03 · Dưa lưới'}</Text>
          <Text fz="sm" c="dimmed">{lang === 'en' ? 'Greenhouse 2 · harvested 12/11/2026' : 'Nhà màng 2 · thu hoạch 12/11/2026'}</Text>
        </div>
        <Box className={classes.qrBox} aria-hidden>
          <Box className={classes.qr} />
          <Box className={classes.qrScan} />
        </Box>
      </Group>
      <Group gap={6} mb="md">
        <Badge>{lang === 'en' ? 'Grade A' : 'Loại A'}</Badge>
        <Badge color="teal">{lang === 'en' ? '1,240 kg' : '1.240 kg'}</Badge>
        <Badge color="gray">VietGAP</Badge>
      </Group>
      <Text fz="sm" fw={600} mb={8}>{lang === 'en' ? 'Journey' : 'Hành trình'}</Text>
      <Group gap={4} wrap="wrap">
        {trace.map((item, i) => (
          <Group key={item} gap={4} wrap="nowrap">
            <Badge variant={i === trace.length - 1 ? 'filled' : 'light'} size="lg">{item}</Badge>
            {i < trace.length - 1 && <IconArrowRight size={14} color="var(--mantine-color-dimmed)" />}
          </Group>
        ))}
      </Group>
      <Group gap={6} mt="md" c="dimmed" fz="xs">
        <IconHistory size={14} /> {lang === 'en' ? 'Every log change is recorded in the audit trail' : 'Mọi thay đổi nhật ký đều được lưu vết'}
      </Group>
    </Paper>
  );
}

function PhoneMock() {
  const { lang } = useI18n();
  return (
    <Box className={classes.phoneWrap}>
      <Box className={classes.phone}>
        <Box className={classes.phoneScreen}>
          <Group justify="space-between" mb="sm">
            <Text fw={800} fz="sm">{lang === 'en' ? 'Good morning 👋' : 'Chào buổi sáng 👋'}</Text>
            <Badge size="xs" color="leaf" variant="dot">online</Badge>
          </Group>
          <SimpleGrid cols={2} spacing={6} mb="sm">
            <PhoneStat label={lang === 'en' ? 'Devices' : 'Thiết bị'} value="12/12" />
            <PhoneStat label={lang === 'en' ? 'Alerts' : 'Cảnh báo'} value="1" warn />
            <PhoneStat label={lang === 'en' ? 'Watered today' : 'Tưới hôm nay'} value={lang === 'en' ? '4 runs' : '4 lần'} />
            <PhoneStat label={lang === 'en' ? 'Water' : 'Nước'} value="620 L" />
          </SimpleGrid>
          <Paper withBorder p={8} radius="md" mb={6}>
            <Group gap={6} wrap="nowrap">
              <IconAlertTriangle size={16} color="var(--mantine-color-orange-6)" />
              <Box style={{ minWidth: 0 }}>
                <Text fz={11} fw={700} truncate>{lang === 'en' ? 'High temp · Greenhouse 1' : 'Nhiệt độ cao · Nhà màng 1'}</Text>
                <Text fz={10} c="dimmed">{lang === 'en' ? '36.2°C · 2m ago' : '36,2°C · 2 phút trước'}</Text>
              </Box>
            </Group>
          </Paper>
          <Paper withBorder p={8} radius="md">
            <Group justify="space-between" mb={4}>
              <Text fz={11} fw={700}>{lang === 'en' ? 'Melon · GH2' : 'Dưa lưới · NM2'}</Text>
              <Text fz={10} c="dimmed">{lang === 'en' ? '34d left' : 'còn 34 ngày'}</Text>
            </Group>
            <Progress value={55} size="sm" radius="xl" />
          </Paper>
          <Stack gap={6} mt="sm">
            {(lang === 'en' ? ['Pump 1', 'Exhaust fan'] : ['Bơm 1', 'Quạt hút']).map((a, i) => (
              <Group key={a} justify="space-between" p={8} style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10 }}>
                <Text fz={11} fw={600}>{a}</Text>
                <Box className={classes.toggle} data-on={i === 0 || undefined} />
              </Group>
            ))}
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}

function PhoneStat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Paper withBorder p={6} radius="md">
      <Text fz={9} c="dimmed">{label}</Text>
      <Text fz="sm" fw={800} c={warn ? 'orange.7' : undefined}>{value}</Text>
    </Paper>
  );
}
