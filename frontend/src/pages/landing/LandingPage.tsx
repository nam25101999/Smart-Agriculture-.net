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
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Logo } from '../../components/AppLayout';
import classes from './Landing.module.css';

const nav = [
  { href: '#tinh-nang', label: 'Tính năng' },
  { href: '#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '#truy-xuat', label: 'Truy xuất QR' },
  { href: '#di-dong', label: 'Ứng dụng di động' },
  { href: '#hoi-dap', label: 'Hỏi đáp' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [opened, { toggle, close }] = useDisclosure();
  const [scroll] = useWindowScroll();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  useEffect(() => { document.title = 'Smart Farm – Nền tảng nông nghiệp thông minh'; }, []);

  const primaryCta = user
    ? <Button component={Link} to="/" rightSection={<IconArrowRight size={16} />}>Vào ứng dụng</Button>
    : <Button component={Link} to="/register">Dùng miễn phí</Button>;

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
              <ActionIcon variant="default" size="lg" radius="md" aria-label="Đổi giao diện sáng/tối"
                onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
                {scheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
              </ActionIcon>
              {!user && <Button component={Link} to="/login" variant="default" visibleFrom="xs">Đăng nhập</Button>}
              <Box visibleFrom="xs">{primaryCta}</Box>
              <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label="Mở menu" />
            </Group>
          </Group>
        </Container>
      </Box>
      <Drawer opened={opened} onClose={close} position="right" size="80%" title={<Logo compact />} hiddenFrom="md">
        <Stack>
          {nav.map((n) => <Anchor key={n.href} href={n.href} onClick={close} c="inherit" fw={500} fz="lg">{n.label}</Anchor>)}
          {!user && <Button component={Link} to="/login" variant="default" fullWidth>Đăng nhập</Button>}
          <Box>{primaryCta}</Box>
        </Stack>
      </Drawer>

      {/* ---------- Hero ---------- */}
      <Box className={classes.hero}>
        <Container size="lg" py={{ base: 48, md: 88 }}>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 40, md: 56 }} style={{ alignItems: 'center' }}>
            <Stack gap="lg">
              <Badge size="lg" variant="light" leftSection={<IconPlant2 size={14} />} w="fit-content">
                IoT · Tưới thông minh · Vụ mùa · Truy xuất QR
              </Badge>
              <Title className={classes.heroTitle}>
                Một nền tảng cho <span className={classes.highlight}>cả nông trại</span> của bạn
              </Title>
              <Text fz={{ base: 'md', sm: 'lg' }} c="dimmed" maw={540}>
                Cảm biến, máy bơm, lịch tưới, nhật ký vụ mùa, thu hoạch và tem QR chung một dữ liệu.
                Smart Farm theo dõi 24/7, tự tưới khi đất khô, tự hoãn khi trời sắp mưa và báo ngay khi có bất thường.
              </Text>
              <Group gap="sm">
                {user
                  ? <Button size="lg" component={Link} to="/" rightSection={<IconArrowRight size={18} />}>Vào ứng dụng</Button>
                  : <Button size="lg" component={Link} to="/register" rightSection={<IconArrowRight size={18} />}>Bắt đầu miễn phí</Button>}
                <Button size="lg" variant="default" component="a" href="#cach-hoat-dong">Xem cách hoạt động</Button>
              </Group>
              <Group gap="lg" c="dimmed" fz="sm">
                <Check>Không giới hạn nông trại</Check>
                <Check>Web + iOS + Android</Check>
                <Check>Giao diện tiếng Việt</Check>
              </Group>
            </Stack>
            <LiveDemo />
          </SimpleGrid>
        </Container>
      </Box>

      {/* ---------- Dải con số ---------- */}
      <Container size="lg" mt={{ base: -8, md: -24 }} pos="relative">
        <Paper withBorder shadow="sm" p={{ base: 'md', sm: 'xl' }}>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="lg">
            <Stat value="24/7" label="giám sát cảm biến & thiết bị" />
            <Stat value="6" label="chỉ số: nhiệt, ẩm, ẩm đất, pH, ánh sáng, CO₂" />
            <Stat value="7 ngày" label="dự báo thời tiết tại vườn" />
            <Stat value="< 1 giây" label="cảnh báo đẩy về điện thoại" />
          </SimpleGrid>
        </Paper>
      </Container>

      {/* ---------- Tính năng ---------- */}
      <Section id="tinh-nang" eyebrow="Tính năng" title="Mọi công cụ của nông trại, chung một chỗ"
        description="Không còn sổ tay, nhóm chat và file Excel rời rạc. Khu vực, vụ mùa, nhật ký, cảm biến và tem QR đều gắn vào cùng một lô.">
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
          <Feature icon={<IconWifi />} color="blue" title="Giám sát IoT thời gian thực"
            text="Nhiệt độ, độ ẩm không khí, độ ẩm đất, pH, ánh sáng, CO₂ cập nhật liên tục, so với ngưỡng tối ưu của từng loại cây." />
          <Feature icon={<IconToggleRight />} color="yellow" title="Điều khiển thiết bị từ xa"
            text="Bật/tắt bơm, van nhỏ giọt, quạt, rèm, đèn, máy phun sương ngay trên điện thoại, có hẹn giờ tự tắt." />
          <Feature icon={<IconCloudRain />} color="cyan" title="Tưới theo thời tiết"
            text="Lịch tưới theo ngày trong tuần, tự bỏ qua khi đất còn ẩm và tự hoãn khi dự báo có mưa. Tiết kiệm nước, không úng rễ." />
          <Feature icon={<IconRobot />} color="grape" title="Luật tự động"
            text="“Nếu độ ẩm đất < 40% thì bật bơm 15 phút”. Tự đặt điều kiện, có thời gian chờ giữa hai lần kích hoạt." />
          <Feature icon={<IconSeeding />} title="Vụ mùa & nhật ký canh tác"
            text="Ghi bón phân, phun thuốc, tỉa cành, làm cỏ kèm vật tư và chi phí. Theo dõi tiến độ đến ngày thu hoạch." />
          <Feature icon={<IconQrcode />} color="teal" title="Thu hoạch & truy xuất QR"
            text="Mỗi lần thu hoạch có mã QR riêng. Người mua quét là thấy vụ trồng, khu vực, nhật ký và ngày thu hoạch." />
          <Feature icon={<IconChartBar />} color="indigo" title="Báo cáo lợi nhuận"
            text="Sản lượng, doanh thu, chi phí, lợi nhuận theo tháng, cây trồng, vụ mùa. Xuất Excel và PDF một chạm." />
          <Feature icon={<IconBell />} color="red" title="Cảnh báo đa kênh"
            text="Vượt ngưỡng, thiết bị mất kết nối… báo ngay trên web, app, email và Telegram, lọc theo mức độ nghiêm trọng." />
          <Feature icon={<IconShieldLock />} color="orange" title="Phân quyền & nhật ký thao tác"
            text="Quản trị viên, quản lý, nông dân. Mọi thay đổi dữ liệu đều được ghi lại: ai, lúc nào, sửa gì." />
        </SimpleGrid>
      </Section>

      {/* ---------- Cách hoạt động ---------- */}
      <Box className={classes.band}>
        <Section id="cach-hoat-dong" eyebrow="Cách hoạt động" title="Từ một chỉ số cảm biến đến một hành động"
          description="Dữ liệu từ vườn đi qua cùng một hệ thống. Hệ thống đối chiếu với ngưỡng của cây trồng, thời tiết và lịch tưới rồi ra quyết định.">
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing="lg">
            <Step n="01" title="Đo" icon={<IconCpu />}
              items={['Trạm cảm biến ESP32 gửi số đo mỗi phút', 'Dự báo thời tiết theo toạ độ nông trại', 'Nhật ký công việc từ app']} />
            <Step n="02" title="Đối chiếu" icon={<IconChartBar />}
              items={['So với ngưỡng tối ưu của cây đang trồng', 'Kiểm tra lượng mưa 24 giờ tới', 'Áp dụng luật tự động bạn đã đặt']} />
            <Step n="03" title="Hành động" icon={<IconDroplet />}
              items={['Bật bơm / quạt, tự tắt khi hết giờ', 'Gửi cảnh báo qua app, email, Telegram', 'Ghi nhật ký tưới và lượng nước']} />
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Tưới theo thời tiết ---------- */}
      <Section>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 32, md: 64 }} style={{ alignItems: 'center' }}>
          <Stack gap="md">
            <Eyebrow>Tưới thông minh</Eyebrow>
            <Title order={2} className={classes.sectionTitle}>Trời sắp mưa? Hệ thống tự hoãn tưới</Title>
            <Text c="dimmed" fz="lg">
              Mỗi lịch tưới có hai ngưỡng an toàn: bỏ qua khi độ ẩm đất còn cao, hoãn khi dự báo mưa vượt mức bạn đặt.
              Không cần ra vườn, không lãng phí nước.
            </Text>
            <List spacing="sm" icon={<ThemeIcon size={22} radius="xl" variant="light"><IconCheck size={14} /></ThemeIcon>}>
              <List.Item>Lịch theo ngày trong tuần, giờ bắt đầu, thời lượng, lượng nước</List.Item>
              <List.Item>Nút “Tưới ngay” cho những lúc cần gấp</List.Item>
              <List.Item>Lịch sử tưới ghi rõ nguồn: thủ công, theo lịch hay tự động</List.Item>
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
              <Eyebrow>Truy xuất nguồn gốc</Eyebrow>
              <Title order={2} className={classes.sectionTitle}>Tem QR cho từng lô thu hoạch</Title>
              <Text c="dimmed" fz="lg">
                Ghi nhận thu hoạch là có ngay mã QR để in lên bao bì. Người mua quét bằng camera điện thoại,
                không cần cài app, thấy toàn bộ hành trình từ gieo trồng đến thu hoạch.
              </Text>
              <List spacing="sm" icon={<ThemeIcon size={22} radius="xl" variant="light"><IconCheck size={14} /></ThemeIcon>}>
                <List.Item>Trang truy xuất công khai, hiển thị đẹp trên điện thoại</List.Item>
                <List.Item>Nhật ký bón phân, phun thuốc minh bạch theo vụ</List.Item>
                <List.Item>Tải ảnh QR chất lượng cao để in tem</List.Item>
              </List>
            </Stack>
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Di động ---------- */}
      <Section id="di-dong">
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 32, md: 64 }} style={{ alignItems: 'center' }}>
          <Stack gap="md">
            <Eyebrow>Ứng dụng di động</Eyebrow>
            <Title order={2} className={classes.sectionTitle}>Nông trại nằm gọn trong túi áo</Title>
            <Text c="dimmed" fz="lg">
              App cho iOS và Android: xem chỉ số từng khu vực, bật/tắt bơm, nhận cảnh báo tức thời ngay cả khi đang ở ngoài đồng.
            </Text>
            <SimpleGrid cols={2} spacing="sm">
              <MiniFeature icon={<IconTemperature size={18} />} text="Chỉ số realtime" />
              <MiniFeature icon={<IconToggleRight size={18} />} text="Điều khiển thiết bị" />
              <MiniFeature icon={<IconAlertTriangle size={18} />} text="Cảnh báo tức thời" />
              <MiniFeature icon={<IconPhoto size={18} />} text="Ảnh hiện trường" />
            </SimpleGrid>
            <Group gap="sm" mt="xs">
              <Badge size="xl" variant="default" leftSection={<IconBrandApple size={16} />}>iOS</Badge>
              <Badge size="xl" variant="default" leftSection={<IconBrandAndroid size={16} />}>Android</Badge>
              <Badge size="xl" variant="default" leftSection={<IconDeviceMobile size={16} />}>Web trên điện thoại</Badge>
            </Group>
          </Stack>
          <PhoneMock />
        </SimpleGrid>
      </Section>

      {/* ---------- Nhà phát triển ---------- */}
      <Box className={classes.dark}>
        <Section eyebrow="Cho đội kỹ thuật" title="API mở, kết nối mọi thiết bị" dark
          description="REST API có tài liệu Swagger, đẩy sự kiện thời gian thực qua SignalR, firmware ESP32 mẫu đi kèm. Mỗi thiết bị có khoá API riêng.">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <Paper p="lg" className={classes.code}>
              <Text fz="xs" c="gray.5" mb="xs">ESP32 gửi số đo · khoá thiết bị riêng</Text>
              <pre>{`POST /api/device-gateway/telemetry
X-Device-Code: ESP32-NHA-MANG-01
X-Device-Key: ••••••••

{ "temperature": 31.4, "humidity": 72,
  "soilMoisture": 38, "soilPh": 6.4 }

→ 200 · luật “Đất khô” kích hoạt: bật Bơm 1 · 15 phút`}</pre>
            </Paper>
            <Stack gap="md">
              <DevItem icon={<IconCode size={20} />} title="REST API + Swagger" text="Toàn bộ chức năng của app đều có API, xác thực JWT, phân trang thống nhất." />
              <DevItem icon={<IconWifi size={20} />} title="Realtime qua SignalR" text="Số đo, cảnh báo, trạng thái thiết bị đẩy về trình duyệt và app tức thì." />
              <DevItem icon={<IconCpu size={20} />} title="Firmware ESP32 mẫu" text="Đọc cảm biến, gửi số đo, nhận lệnh bật/tắt relay. Nạp là chạy." />
              <DevItem icon={<IconFileSpreadsheet size={20} />} title="Xuất dữ liệu" text="Báo cáo Excel/PDF, ảnh và tài liệu đính kèm theo từng lô, vụ, lần thu hoạch." />
            </Stack>
          </SimpleGrid>
        </Section>
      </Box>

      {/* ---------- Hỏi đáp ---------- */}
      <Section id="hoi-dap" eyebrow="Câu hỏi thường gặp" title="Bạn hỏi, Smart Farm trả lời">
        <Accordion variant="separated" radius="lg" maw={820} mx="auto" chevronPosition="right">
          {faqs.map((f) => (
            <Accordion.Item key={f.q} value={f.q}>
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
            <Text fz="sm" fw={700} tt="uppercase" opacity={0.85} style={{ letterSpacing: 1.5 }}>Sẵn sàng ra đồng</Text>
            <Title order={2} fz={{ base: 28, md: 40 }} c="white">Tạo nông trại đầu tiên trong 1 phút</Title>
            <Text c="white" opacity={0.9} maw={560}>
              Đăng ký tài khoản, thêm nông trại và khu vực, gắn cảm biến. Mọi thứ còn lại Smart Farm lo.
            </Text>
            <Group gap="sm" mt="sm" justify="center">
              {user
                ? <Button size="lg" color="white" c="leaf.8" component={Link} to="/" rightSection={<IconArrowRight size={18} />}>Vào ứng dụng</Button>
                : <>
                    <Button size="lg" color="white" c="leaf.8" component={Link} to="/register" rightSection={<IconArrowRight size={18} />}>Đăng ký miễn phí</Button>
                    <Button size="lg" variant="outline" color="white" component={Link} to="/login">Đăng nhập</Button>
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
              <Text c="dimmed" fz="sm">Nền tảng quản lý nông nghiệp thông minh: IoT, tưới tự động, vụ mùa và truy xuất nguồn gốc.</Text>
            </Stack>
            <FooterCol title="Sản phẩm" links={[['#tinh-nang', 'Tính năng'], ['#cach-hoat-dong', 'Cách hoạt động'], ['#truy-xuat', 'Truy xuất QR'], ['#di-dong', 'Ứng dụng di động']]} />
            <FooterCol title="Tài khoản" links={user ? [['/', 'Vào ứng dụng'], ['/profile', 'Hồ sơ cá nhân']] : [['/login', 'Đăng nhập'], ['/register', 'Đăng ký'], ['/forgot-password', 'Quên mật khẩu']]} router />
            <Stack gap={8}>
              <Text fw={700} fz="sm">Kết nối</Text>
              <Group gap={8} c="dimmed" fz="sm"><IconMail size={16} /> Cảnh báo qua email</Group>
              <Group gap={8} c="dimmed" fz="sm"><IconBrandTelegram size={16} /> Cảnh báo qua Telegram</Group>
              <Group gap={8} c="dimmed" fz="sm"><IconUsers size={16} /> Không giới hạn người dùng</Group>
            </Stack>
          </SimpleGrid>
          <Text c="dimmed" fz="xs" mt={32}>© {new Date().getFullYear()} Smart Farm. Nông nghiệp thông minh, làm tại Việt Nam.</Text>
        </Container>
      </Box>
    </Box>
  );
}

const faqs = [
  { q: 'Smart Farm phù hợp với quy mô nào?', a: 'Từ vườn nhà vài trăm m² đến trang trại nhiều khu vực, nhà màng, thuỷ canh. Một tài khoản quản lý được nhiều nông trại, mỗi nông trại chia nhiều khu vực.' },
  { q: 'Tôi cần mua thiết bị gì?', a: 'Một bo mạch ESP32 kèm cảm biến nhiệt-ẩm, độ ẩm đất và module relay để điều khiển bơm. Firmware mẫu có sẵn, chỉ cần điền Wi-Fi, mã thiết bị và khoá API được cấp trong app. Chưa có thiết bị vẫn dùng được phần vụ mùa, nhật ký, thu hoạch và báo cáo.' },
  { q: 'Thiết bị mất mạng thì sao?', a: 'Hệ thống theo dõi nhịp kết nối của từng thiết bị. Khi một trạm im lặng quá lâu, bạn nhận cảnh báo “thiết bị mất kết nối” để kiểm tra kịp thời. Bơm đang chạy có hẹn giờ tự tắt.' },
  { q: 'Nhiều người cùng làm trong một nông trại được không?', a: 'Được. Có 3 vai trò: quản trị viên, quản lý và nông dân. Quản trị viên tạo tài khoản, phân quyền, khoá/mở tài khoản; mọi thao tác thay đổi dữ liệu đều được ghi lại.' },
  { q: 'Người mua quét QR có cần cài app không?', a: 'Không. Mã QR mở một trang web công khai hiển thị thông tin lô hàng: cây trồng, khu vực, vụ, ngày thu hoạch, phân loại và nhật ký canh tác.' },
  { q: 'Dữ liệu của tôi được lưu ở đâu?', a: 'Smart Farm có thể triển khai trên máy chủ của chính bạn hoặc của hợp tác xã. Dữ liệu nằm trong cơ sở dữ liệu SQL Server do bạn quản lý, có hướng dẫn sao lưu và khôi phục.' },
];

/* ================= Thành phần phụ ================= */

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

function Feature({ icon, title, text, color = 'leaf' }: { icon: ReactNode; title: string; text: string; color?: string }) {
  return (
    <Card className={classes.feature}>
      <ThemeIcon size={46} radius="md" variant="light" color={color} mb="md">{icon}</ThemeIcon>
      <Text fw={700} fz="lg" mb={6}>{title}</Text>
      <Text c="dimmed" fz="sm" lh={1.6}>{text}</Text>
    </Card>
  );
}

function Step({ n, title, icon, items }: { n: string; title: string; icon: ReactNode; items: string[] }) {
  return (
    <Card className={classes.step}>
      <Group justify="space-between" mb="md">
        <ThemeIcon size={46} radius="md" variant="gradient" gradient={{ from: 'leaf.6', to: 'teal.6', deg: 135 }}>{icon}</ThemeIcon>
        <Text fz={40} fw={800} c="leaf.2" lh={1} className={classes.stepNo}>{n}</Text>
      </Group>
      <Text fw={700} fz="xl" mb="sm">{title}</Text>
      <List spacing={8} fz="sm" c="dimmed" icon={<IconCheck size={15} color="var(--mantine-color-leaf-6)" />} center>
        {items.map((i) => <List.Item key={i}>{i}</List.Item>)}
      </List>
    </Card>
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

const demoSteps = [
  { label: 'Nhận số đo từ trạm cảm biến', detail: 'Nhà màng 2 · độ ẩm đất 34%', time: '0,2s' },
  { label: 'So với ngưỡng của cây trồng', detail: 'Dưa lưới cần 45–70% → đang khô', time: '0,3s' },
  { label: 'Kiểm tra thời tiết 24 giờ tới', detail: 'Mưa dự báo 0,4 mm · không hoãn', time: '0,6s' },
  { label: 'Luật “Đất khô” kích hoạt', detail: 'Bật Bơm 1 trong 15 phút', time: '0,8s' },
  { label: 'Báo về điện thoại', detail: 'Gửi app + Telegram cho quản lý', time: '0,9s' },
  { label: 'Ghi nhật ký tưới', detail: 'Nguồn: tự động · 150 lít', time: '1,0s' },
];

function LiveDemo() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setStep(demoSteps.length); return; }
    const t = setInterval(() => setStep((s) => (s >= demoSteps.length + 2 ? 0 : s + 1)), 900);
    return () => clearInterval(t);
  }, []);
  const done = Math.min(step, demoSteps.length);
  return (
    <Paper withBorder shadow="xl" p={{ base: 'md', sm: 'lg' }} className={classes.demo}>
      <Group justify="space-between" mb="md" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <ThemeIcon size={30} radius="md" variant="light"><IconPlant2 size={18} /></ThemeIcon>
          <div>
            <Text fw={700} fz="sm">Nhà màng 2 · Dưa lưới</Text>
            <Text fz="xs" c="dimmed">Vụ DL-2026-03 · ngày 41/75</Text>
          </div>
        </Group>
        <Badge color="red" variant="dot">trực tiếp</Badge>
      </Group>
      <SimpleGrid cols={3} spacing="xs" mb="md">
        <Metric label="Nhiệt độ" value="31,4°C" />
        <Metric label="Độ ẩm" value="72%" />
        <Metric label="Ẩm đất" value={done >= 4 ? '↑ 38%' : '34%'} warn={done < 4} />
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

const forecast = [
  { d: 'T2', icon: '☀️', rain: 0, t: '24–33°' },
  { d: 'T3', icon: '⛅', rain: 1, t: '24–32°' },
  { d: 'T4', icon: '🌧️', rain: 18, t: '23–28°' },
  { d: 'T5', icon: '🌦️', rain: 6, t: '23–30°' },
  { d: 'T6', icon: '☀️', rain: 0, t: '24–33°' },
];

function WeatherMock() {
  return (
    <Paper withBorder shadow="md" p="lg">
      <Group justify="space-between" mb="md">
        <div>
          <Text fw={700}>Thời tiết tại vườn</Text>
          <Text fz="xs" c="dimmed">Nông trại Đức Trọng · Lâm Đồng</Text>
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
        <ScheduleRow title="Tưới sáng · 06:00" status="Đã tưới · 20 phút" color="leaf" />
        <ScheduleRow title="Tưới sáng · T4" status="Hoãn · dự báo mưa 18 mm" color="blue" />
        <ScheduleRow title="Tưới chiều · 17:00" status="Bỏ qua · ẩm đất 68%" color="gray" />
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

const trace = ['Gieo hạt', 'Bón lót', 'Bón thúc ×3', 'Phun sinh học', 'Thu hoạch'];

function TraceMock() {
  return (
    <Paper withBorder shadow="md" p="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap" mb="md">
        <div>
          <Text fz="xs" c="dimmed">Lô thu hoạch</Text>
          <Text fw={800} fz="lg">DL-2026-03 · Dưa lưới</Text>
          <Text fz="sm" c="dimmed">Nhà màng 2 · thu hoạch 12/11/2026</Text>
        </div>
        <Box className={classes.qr} aria-hidden />
      </Group>
      <Group gap={6} mb="md">
        <Badge>Loại A</Badge><Badge color="teal">1.240 kg</Badge><Badge color="gray">VietGAP</Badge>
      </Group>
      <Text fz="sm" fw={600} mb={8}>Hành trình</Text>
      <Group gap={4} wrap="wrap">
        {trace.map((t, i) => (
          <Group key={t} gap={4} wrap="nowrap">
            <Badge variant={i === trace.length - 1 ? 'filled' : 'light'} size="lg">{t}</Badge>
            {i < trace.length - 1 && <IconArrowRight size={14} color="var(--mantine-color-dimmed)" />}
          </Group>
        ))}
      </Group>
      <Group gap={6} mt="md" c="dimmed" fz="xs"><IconHistory size={14} /> Mọi thay đổi nhật ký đều được lưu vết</Group>
    </Paper>
  );
}

function PhoneMock() {
  return (
    <Box className={classes.phone}>
      <Box className={classes.phoneScreen}>
        <Group justify="space-between" mb="sm">
          <Text fw={800} fz="sm">Chào buổi sáng 👋</Text>
          <Badge size="xs" color="leaf" variant="dot">online</Badge>
        </Group>
        <SimpleGrid cols={2} spacing={6} mb="sm">
          <PhoneStat label="Thiết bị" value="12/12" />
          <PhoneStat label="Cảnh báo" value="1" warn />
          <PhoneStat label="Tưới hôm nay" value="4 lần" />
          <PhoneStat label="Nước" value="620 L" />
        </SimpleGrid>
        <Paper withBorder p={8} radius="md" mb={6}>
          <Group gap={6} wrap="nowrap">
            <IconAlertTriangle size={16} color="var(--mantine-color-orange-6)" />
            <Box style={{ minWidth: 0 }}>
              <Text fz={11} fw={700} truncate>Nhiệt độ cao · Nhà màng 1</Text>
              <Text fz={10} c="dimmed">36,2°C · 2 phút trước</Text>
            </Box>
          </Group>
        </Paper>
        <Paper withBorder p={8} radius="md">
          <Group justify="space-between" mb={4}><Text fz={11} fw={700}>Dưa lưới · NM2</Text><Text fz={10} c="dimmed">còn 34 ngày</Text></Group>
          <Progress value={55} size="sm" radius="xl" />
        </Paper>
        <Stack gap={6} mt="sm">
          {['Bơm 1', 'Quạt hút'].map((a, i) => (
            <Group key={a} justify="space-between" p={8} style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 10 }}>
              <Text fz={11} fw={600}>{a}</Text>
              <Box className={classes.toggle} data-on={i === 0 || undefined} />
            </Group>
          ))}
        </Stack>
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
