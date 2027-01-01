import { useState } from 'react';
import type { ReactNode } from 'react';
import { Bell, Command, FileText, Folder, Layers, Plus, Search, Settings, Sparkles } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Alert,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  AppShell,
  AreaChart,
  Avatar,
  AvatarGroup,
  Badge,
  Banner,
  BarChart,
  BentoGrid,
  BentoItem,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Calendar,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Carousel,
  Checkbox,
  Cluster,
  CodeBlock,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  ColorPicker,
  Combobox,
  CommandPalette,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  DataTable,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Divider,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  FieldDescription,
  FieldLabel,
  FileDropzone,
  FloatingNav,
  FloatingNavLink,
  GlassSurface,
  Heading,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Input,
  InputGroup,
  InputOTP,
  Kbd,
  LineChart,
  Link,
  Marquee,
  MeasuredShape,
  MediaFrame,
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarSeparator,
  MenubarTrigger,
  MultiSelect,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NumberField,
  Pagination,
  PasswordInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  PropertyInspector,
  RadioGroup,
  RadioItem,
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
  Scrim,
  ScrollArea,
  ScrollStage,
  ScrollTrack,
  ScrollTrackItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sidebar,
  SidebarGroup,
  SidebarItem,
  SidebarSection,
  SidebarToggle,
  Skeleton,
  Slider,
  Sparkline,
  Spinner,
  SplitButton,
  SplitLayout,
  SplitMain,
  SplitSide,
  Stack,
  Stat,
  StatusDot,
  Stepper,
  Surface,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TagInput,
  Text,
  Textarea,
  TileStrip,
  TileStripItem,
  TimePicker,
  Timeline,
  ToastProvider,
  Toggle,
  ToggleGroup,
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  TreeView,
  VisuallyHidden,
  useToast,
} from '@mozole/monolith';
import type { DataTableColumn, DateRange, TreeItem } from '@mozole/monolith';
import { MonolithMark, MonolithWordmark } from './brand.tsx';

export interface ComponentFixture {
  slug: string;
  name: string;
  render: () => ReactNode;
}

interface SampleRow {
  id: string;
  token: string;
  editorial: string;
  dense: string;
}

const SAMPLE_COLUMNS: DataTableColumn<SampleRow>[] = [
  { id: 'token', header: 'Token', accessor: (r) => r.token, sortable: true },
  { id: 'editorial', header: 'Editorial', accessor: (r) => r.editorial },
  { id: 'dense', header: 'Dense', accessor: (r) => r.dense },
];

const SAMPLE_ROWS: SampleRow[] = [
  { id: '1', token: 'Cap Mp', editorial: '60px', dense: '20px' },
  { id: '2', token: 'Body B(0)', editorial: '15.00px', dense: '12.59px' },
  { id: '3', token: 'Button md', editorial: '45px', dense: '30px' },
];

const SAMPLE_TREE: TreeItem[] = [
  {
    id: 'packages',
    label: 'packages',
    icon: <Folder size={15} />,
    children: [
      {
        id: 'core',
        label: 'core',
        icon: <Folder size={15} />,
        children: [
          { id: 'geometry', label: 'geometry.ts', icon: <FileText size={15} /> },
          { id: 'color', label: 'color.ts', icon: <FileText size={15} /> },
        ],
      },
      { id: 'ui', label: 'ui (70 components)', icon: <Layers size={15} /> },
    ],
  },
];

function ToggleFixture() {
  const [align, setAlign] = useState<string[]>(['center']);
  return (
    <Cluster level={2}>
      <ToggleGroup
        size="sm"
        variant="subtle"
        value={align}
        onValueChange={(vals) => {
          if (vals.length > 0) setAlign(vals);
        }}
        aria-label="Text alignment"
      >
        <Toggle value="left">Left</Toggle>
        <Toggle value="center">Center</Toggle>
        <Toggle value="right">Right</Toggle>
      </ToggleGroup>
      <Toggle size="sm" variant="outline" defaultPressed>
        Pin
      </Toggle>
    </Cluster>
  );
}

function ComboboxFixture() {
  const [val, setVal] = useState<string | null>('editorial');
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
      <Field>
        <FieldLabel>Profile</FieldLabel>
        <Combobox
          ariaLabel="Profile"
          value={val}
          onValueChange={setVal}
          placeholder="Search profile..."
          options={[
            { value: 'editorial', label: 'Editorial Profile', description: 'Showcase and reading' },
            { value: 'dense', label: 'Dense Profile', description: 'Workspaces and inspectors' },
            { value: 'glass', label: 'Optical Glass', description: 'Cubic meniscus optics' },
          ]}
        />
      </Field>
    </div>
  );
}

function CheckboxFixture() {
  const [checked, setChecked] = useState(true);
  return (
    <Stack level={2}>
      <Checkbox checked={checked} onCheckedChange={setChecked} label="Enforce concentric nesting" />
      <Checkbox defaultChecked={false} label="Enable tabular figures" />
    </Stack>
  );
}

function SwitchFixture() {
  const [on, setOn] = useState(true);
  return <Switch checked={on} onCheckedChange={setOn} label="Optical meniscus refraction" />;
}

function SliderFixture() {
  const [val, setVal] = useState(60);
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
      <Slider
        label="Base Measure (M)"
        min={20}
        max={100}
        value={val}
        onValueChange={(v) => setVal(typeof v === 'number' ? v : v[0])}
      />
    </div>
  );
}

function OtpFixture() {
  const [otp, setOtp] = useState('603142');
  return <InputOTP length={6} value={otp} onChange={setOtp} />;
}

function TagFixture() {
  const [tags, setTags] = useState(['monolith', 'superellipse', 'oklch']);
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
      <TagInput value={tags} onChange={setTags} placeholder="Add token..." />
    </div>
  );
}

function ColorPickerFixture() {
  const [hex, setHex] = useState('#9046cf');
  return <ColorPicker value={hex} onChange={setHex} />;
}

function CalendarFixture() {
  const [date, setDate] = useState<Date | null>(() => new Date());
  return <Calendar mode="single" selected={date} onSelect={setDate} locale="en" />;
}

function DatePickerFixture() {
  const [date, setDate] = useState<Date | null>(() => new Date());
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-date-min)' }}>
      <DatePicker value={date} onChange={setDate} locale="en" />
    </div>
  );
}

function DateRangePickerFixture() {
  const [range, setRange] = useState<DateRange>(() => {
    const start = new Date();
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start, end };
  });
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-range-min)' }}>
      <DateRangePicker value={range} onChange={setRange} locale="en" />
    </div>
  );
}

function FloatingNavFixture() {
  const [lang, setLang] = useState<'tr' | 'en'>('en');
  const [compact, setCompact] = useState(false);
  return (
    <Stack level={2} style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button size="xs" variant="secondary" onClick={() => setCompact((v) => !v)}>
          {compact ? 'Expand Islands' : 'Preview Compact (Scroll Down)'}
        </Button>
      </div>
      <FloatingNav
        layout="split"
        sticky={false}
        compact={compact}
        onCompactChange={setCompact}
        brand={<MonolithWordmark height={15} />}
        switcher={
          <ToggleGroup
            bare
            size="sm"
            variant="subtle"
            value={[lang]}
            onValueChange={(vals) => {
              const next = vals[0];
              if (next === 'tr' || next === 'en') setLang(next);
            }}
            aria-label="Language switch"
          >
            <Toggle value="en">EN</Toggle>
            <Toggle value="tr">TR</Toggle>
          </ToggleGroup>
        }
        links={
          <>
            <FloatingNavLink href="#components/floating-nav" active>Components</FloatingNavLink>
            <FloatingNavLink href="#components/floating-nav">Foundations</FloatingNavLink>
            <FloatingNavLink href="#components/floating-nav">Guidelines</FloatingNavLink>
          </>
        }
        actions={<Button size="sm" variant="primary">Get Started</Button>}
      />
    </Stack>
  );
}

function SidebarFixture() {
  const [collapsed, setCollapsed] = useState(false);
  const [activeId, setActiveId] = useState('components');
  return (
    <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }} data-testid="sidebar-host">
      <Sidebar
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        header={
          <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
            {!collapsed && <MonolithWordmark height={13} />}
            <SidebarToggle />
          </div>
        }
      >
        <SidebarSection title="Library">
          <SidebarItem
            icon={<Layers size={15} />}
            label="Components"
            badge={85}
            active={activeId === 'components'}
            onClick={() => setActiveId('components')}
          />
          <SidebarGroup
            icon={<Folder size={15} />}
            label="Design System Foundations & Tokens"
            badge={2}
            defaultOpen
          >
            <SidebarItem
              label="Concentric Superellipse Geometry"
              active={activeId === 'geometry'}
              onClick={() => setActiveId('geometry')}
            />
            <SidebarItem
              label="OKLCH & APCA Contrast Locks"
              active={activeId === 'contrast'}
              onClick={() => setActiveId('contrast')}
            />
          </SidebarGroup>
          <SidebarItem
            icon={<Settings size={15} />}
            label="Preferences"
            active={activeId === 'settings'}
            onClick={() => setActiveId('settings')}
          />
        </SidebarSection>
      </Sidebar>
    </div>
  );
}

function PaginationFixture() {
  const [page, setPage] = useState(3);
  return <Pagination totalPages={12} page={page} onPageChange={setPage} />;
}

function CommandPaletteFixture() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        leadingIcon={<Command size={15} />}
        onClick={() => setOpen(true)}
      >
        Open Command Palette (⌘K)
      </Button>
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        items={[
          { id: 'card', label: 'Create Concentric Card', group: 'Components', shortcut: ['⌘', 'N'] },
          { id: 'density', label: 'Toggle Editorial / Dense', group: 'View', shortcut: ['⌘', 'D'] },
          { id: 'audit', label: 'Inspect APCA Contrast', group: 'Audit', shortcut: ['⌘', 'K'] },
        ]}
      />
    </>
  );
}

function ToastFixtureInner() {
  const toast = useToast();
  return (
    <Cluster level={1}>
      <Button
        size="sm"
        variant="secondary"
        leadingIcon={<Bell size={15} />}
        onClick={() =>
          toast.add({
            title: 'Tokens synchronized',
            description: 'Frosted glass toast with full superellipse contour.',
            type: 'info',
          })
        }
      >
        Info Toast
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          toast.add({
            title: 'Build verified',
            description: 'Zero geometry errors across all shapes.',
            type: 'success',
          })
        }
      >
        Success Toast
      </Button>
    </Cluster>
  );
}

export const COMPONENT_FIXTURES: ComponentFixture[] = [
  // Wave 1 — Surfaces & Actions (12)
  {
    slug: 'surface',
    name: 'Surface',
    render: () => (
      <div className="harness-grid-3" style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <Surface tier={1} bordered style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Tier 1</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Ground canvas</Text>
        </Surface>
        <Surface tier={2} bordered elevation={1} style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Tier 2</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Primary surface</Text>
        </Surface>
        <Surface tier={3} bordered elevation={2} style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Tier 3</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Elevated recess</Text>
        </Surface>
      </div>
    ),
  },
  {
    slug: 'card',
    name: 'Card',
    render: () => (
      <Card padding="md" elevation={1} style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <CardHeader>
          <Heading step={2}>Concentric Card</Heading>
        </CardHeader>
        <CardBody>
          <Text variant="muted">
            Padding adapts automatically to the measured superellipse corner radius in both densities.
          </Text>
        </CardBody>
        <CardFooter style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-tight)' }}>
          <Button size="sm" variant="ghost">Dismiss</Button>
          <Button size="sm" variant="primary">Apply</Button>
        </CardFooter>
      </Card>
    ),
  },
  {
    slug: 'bento-grid',
    name: 'BentoGrid',
    render: () => (
      <BentoGrid maxColumns={3} style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <BentoItem weight={2} style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Primary Tile</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>
            Adapts column span dynamically via live container columns.
          </Text>
        </BentoItem>
        <BentoItem style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Secondary</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>M = 60, n = 3</Text>
        </BentoItem>
      </BentoGrid>
    ),
  },
  {
    slug: 'split-layout',
    name: 'SplitLayout',
    render: () => (
      <SplitLayout style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <SplitMain>
          <Surface tier={2} bordered style={{ padding: 'var(--space-loose)' }}>
            <Text variant="label">SplitMain (1.42fr)</Text>
            <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Primary editorial or workspace surface.</Text>
          </Surface>
        </SplitMain>
        <SplitSide>
          <Surface tier={2} bordered style={{ padding: 'var(--space-loose)' }}>
            <Text variant="label">SplitSide (1fr)</Text>
            <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Inspector or metadata rail.</Text>
          </Surface>
        </SplitSide>
      </SplitLayout>
    ),
  },
  {
    slug: 'glass-surface',
    name: 'GlassSurface',
    render: () => (
      <MeasuredShape
        fallbackShortSide={155}
        safePadding="block"
        style={{
          position: 'relative',
          display: 'flex',
          width: '100%',
          maxWidth: 'var(--measure-min)',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-loose)',
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 20% 30%, color-mix(in oklab, var(--accent) 45%, transparent), transparent 55%), radial-gradient(circle at 80% 70%, color-mix(in oklab, var(--status-success-ink) 32%, transparent), transparent 55%), var(--surface-1)',
        }}
      >
        <GlassSurface variant="clear" padding="md">
          <Text variant="label">Clear Glass</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Zero tint · cubic meniscus</Text>
        </GlassSurface>
        <GlassSurface variant="frosted" padding="md">
          <Text variant="label">Frosted Glass</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Neutral ink/paper frost</Text>
        </GlassSurface>
      </MeasuredShape>
    ),
  },
  {
    slug: 'heading',
    name: 'Heading',
    render: () => (
      <Stack level={1} style={{ textAlign: 'left' }}>
        <Heading step={4} as="h1">Mathematical Craft</Heading>
        <Heading step={2} as="h2">Continuous Curvature</Heading>
        <Heading step={1} as="h3">Inverse Continuity</Heading>
      </Stack>
    ),
  },
  {
    slug: 'text',
    name: 'Text',
    render: () => (
      <Stack level={1} style={{ maxWidth: 'var(--measure-min)' }}>
        <Text variant="body">Primary body prose calibrated to meet APCA Lc 75 across both polarities.</Text>
        <Text variant="muted">Secondary supporting detail tuned against elevated surfaces.</Text>
        <Text variant="label">Metadata Label · 12px Minimum Floor</Text>
      </Stack>
    ),
  },
  {
    slug: 'badge',
    name: 'Badge',
    render: () => (
      <Cluster level={1} intensity="roomy">
        <Badge variant="neutral">Neutral</Badge>
        <Badge variant="accent">v0.1</Badge>
        <Badge variant="success">Verified</Badge>
        <Badge variant="warning">Pending</Badge>
        <Badge variant="danger">Error</Badge>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-micro)', fontSize: 'var(--text-label)', color: 'var(--ink-secondary)' }}>
          <StatusDot variant="success" pulse />
          Live
        </span>
      </Cluster>
    ),
  },
  {
    slug: 'divider',
    name: 'Divider',
    render: () => (
      <Stack level={2} style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <Divider />
        <Divider label="Section Break" />
      </Stack>
    ),
  },
  {
    slug: 'button',
    name: 'Button',
    render: () => (
      <Cluster level={2}>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Delete</Button>
        <Button variant="primary" loading>Saving</Button>
      </Cluster>
    ),
  },
  {
    slug: 'icon-button',
    name: 'IconButton',
    render: () => (
      <Cluster level={2}>
        <IconButton aria-label="Add item" variant="primary">
          <Plus size={15} />
        </IconButton>
        <IconButton aria-label="Add secondary" variant="secondary">
          <Plus size={15} />
        </IconButton>
        <IconButton aria-label="Open settings" variant="ghost">
          <Settings size={15} />
        </IconButton>
      </Cluster>
    ),
  },
  {
    slug: 'toggle',
    name: 'Toggle & ToggleGroup',
    render: () => <ToggleFixture />,
  },

  // Wave 2 — Core Forms (11)
  {
    slug: 'field',
    name: 'Field',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>Project Name</FieldLabel>
          <Input defaultValue="Monolith Design System" />
          <FieldDescription>Labels wire automatically to input focus and aria-describedby.</FieldDescription>
        </Field>
      </div>
    ),
  },
  {
    slug: 'input',
    name: 'Input',
    render: () => (
      <Stack level={2} style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>Design token</FieldLabel>
          <Input placeholder="Search design tokens..." />
        </Field>
        <Field invalid>
          <FieldLabel>Token value</FieldLabel>
          <Input defaultValue="Invalid token value" invalid />
        </Field>
      </Stack>
    ),
  },
  {
    slug: 'input-group',
    name: 'InputGroup',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>Filter components</FieldLabel>
          <InputGroup leading={<Search size={15} />} trailing="⌘K">
            <Input placeholder="Filter components..." />
          </InputGroup>
        </Field>
      </div>
    ),
  },
  {
    slug: 'textarea',
    name: 'Textarea',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <Field>
          <FieldLabel>Design notes</FieldLabel>
          <Textarea rows={3} placeholder="Write concise design notes..." />
        </Field>
      </div>
    ),
  },
  {
    slug: 'number-field',
    name: 'NumberField',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-menu-min)' }}>
        <Field>
          <FieldLabel>Base measure</FieldLabel>
          <NumberField defaultValue={60} min={12} max={120} step={4} inputAriaLabel="Base measure" />
        </Field>
      </div>
    ),
  },
  {
    slug: 'select',
    name: 'Select',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-date-min)' }}>
        <Select
          defaultValue="editorial"
          items={{
            editorial: 'Editorial (M = 60)',
            dense: 'Dense (M / 3 = 20)',
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Choose density" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="editorial">Editorial (M = 60)</SelectItem>
            <SelectItem value="dense">Dense (M / 3 = 20)</SelectItem>
          </SelectContent>
        </Select>
      </div>
    ),
  },
  {
    slug: 'combobox',
    name: 'Combobox',
    render: () => <ComboboxFixture />,
  },
  {
    slug: 'checkbox',
    name: 'Checkbox',
    render: () => <CheckboxFixture />,
  },
  {
    slug: 'radio-group',
    name: 'RadioGroup',
    render: () => (
      <RadioGroup defaultValue="dark">
        <RadioItem value="dark" label="Dark Polarity (#0d0a07)" />
        <RadioItem value="light" label="Light Polarity (#f4f1ea)" />
      </RadioGroup>
    ),
  },
  {
    slug: 'switch',
    name: 'Switch',
    render: () => <SwitchFixture />,
  },
  {
    slug: 'slider',
    name: 'Slider',
    render: () => <SliderFixture />,
  },

  // Wave 3 — Advanced Forms (7)
  {
    slug: 'input-otp',
    name: 'InputOTP',
    render: () => <OtpFixture />,
  },
  {
    slug: 'tag-input',
    name: 'TagInput',
    render: () => <TagFixture />,
  },
  {
    slug: 'color-picker',
    name: 'ColorPicker',
    render: () => <ColorPickerFixture />,
  },
  {
    slug: 'calendar',
    name: 'Calendar',
    render: () => <CalendarFixture />,
  },
  {
    slug: 'date-picker',
    name: 'DatePicker',
    render: () => <DatePickerFixture />,
  },
  {
    slug: 'date-range-picker',
    name: 'DateRangePicker',
    render: () => <DateRangePickerFixture />,
  },
  {
    slug: 'file-dropzone',
    name: 'FileDropzone',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <FileDropzone accept="image/*,.pdf" maxSizeBytes={5 * 1024 * 1024} />
      </div>
    ),
  },

  // Wave 4 — Navigation (9)
  {
    slug: 'floating-nav',
    name: 'FloatingNav',
    render: () => <FloatingNavFixture />,
  },
  {
    slug: 'toolbar',
    name: 'Toolbar',
    render: () => (
      <Toolbar>
        <ToolbarGroup>
          <ToolbarButton pressed>Bold</ToolbarButton>
          <ToolbarButton>Italic</ToolbarButton>
          <ToolbarButton>Code</ToolbarButton>
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarButton variant="accent">Publish</ToolbarButton>
      </Toolbar>
    ),
  },
  {
    slug: 'split-button',
    name: 'SplitButton',
    render: () => (
      <SplitButton
        label="Save"
        items={[
          { id: 'draft', label: 'Save as Draft', shortcut: '⌘S' },
          { id: 'export', label: 'Export CSS', shortcut: '⌘E' },
          { id: 'delete', label: 'Discard Changes', destructive: true, separatorBefore: true },
        ]}
      />
    ),
  },
  {
    slug: 'menubar',
    name: 'Menubar',
    render: () => (
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarLabel>Workspace</MenubarLabel>
            <MenubarItem shortcut="⌘N">New Component</MenubarItem>
            <MenubarSeparator />
            <MenubarItem shortcut="⌘E">Export CSS</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarItem>Editorial Profile</MenubarItem>
            <MenubarItem>Dense Profile</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    ),
  },
  {
    slug: 'navigation-menu',
    name: 'NavigationMenu',
    render: () => (
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Foundations</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div style={{ display: 'grid', width: 'var(--panel-popover)', gap: 'var(--space-inline)', padding: 'var(--space-inline)' }}>
                <NavigationMenuLink href="#components/navigation-menu" title="Geometry" description="Hyperbolic superellipse corners" active />
                <NavigationMenuLink href="#components/navigation-menu" title="Optical Glass" description="Two-tier cubic meniscus optics" />
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    ),
  },
  {
    slug: 'sidebar',
    name: 'Sidebar',
    render: () => <SidebarFixture />,
  },
  {
    slug: 'tabs',
    name: 'Tabs',
    render: () => (
      <Tabs defaultValue="overview" variant="pill" style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="geometry">Geometry</TabsTrigger>
          <TabsTrigger value="accessibility">Accessibility</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" style={{ paddingTop: 'var(--space-sibling)' }}>
          <Text variant="muted">Sliding C2 indicator glides smoothly between panels.</Text>
        </TabsContent>
        <TabsContent value="geometry" style={{ paddingTop: 'var(--space-sibling)' }}>
          <Text variant="muted">Concentric inner radius tracks the outer TabsList border.</Text>
        </TabsContent>
        <TabsContent value="accessibility" style={{ paddingTop: 'var(--space-sibling)' }}>
          <Text variant="muted">Full roving arrow-key navigation with APCA focus rings.</Text>
        </TabsContent>
      </Tabs>
    ),
  },
  {
    slug: 'breadcrumb',
    name: 'Breadcrumb',
    render: () => (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="#">Monolith</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink href="#components/surface">Components</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>Breadcrumb</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    ),
  },
  {
    slug: 'pagination',
    name: 'Pagination',
    render: () => <PaginationFixture />,
  },

  // Wave 5 — Overlays (9)
  {
    slug: 'dialog',
    name: 'Dialog',
    render: () => (
      <Dialog>
        <DialogTrigger render={<Button variant="primary" />}>Open Dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Design Tokens</DialogTitle>
            <DialogDescription>Level 4 frosted optical glass with C2 radial scrim and concentric close inset.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>Close</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ),
  },
  {
    slug: 'alert-dialog',
    name: 'AlertDialog',
    render: () => (
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>Delete Workspace</AlertDialogTrigger>
        <AlertDialogContent destructive>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete workspace?</AlertDialogTitle>
            <AlertDialogDescription>This action permanently removes all stored snapshots and cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel render={<Button variant="secondary" />}>Cancel</AlertDialogCancel>
            <AlertDialogAction render={<Button variant="destructive" />}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ),
  },
  {
    slug: 'drawer',
    name: 'Drawer',
    render: () => (
      <Drawer>
        <DrawerTrigger render={<Button variant="secondary" />}>Open Drawer</DrawerTrigger>
        <DrawerContent side="right">
          <DrawerHeader>
            <DrawerTitle>Monolith Drawer</DrawerTitle>
            <DrawerDescription>Floating frosted optical glass slab with rubber-band drag physics.</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Text variant="muted">Drag right to dismiss, or pull left to feel hyperbolic resistance.</Text>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    ),
  },
  {
    slug: 'command-palette',
    name: 'CommandPalette',
    render: () => <CommandPaletteFixture />,
  },
  {
    slug: 'popover',
    name: 'Popover',
    render: () => (
      <Popover>
        <PopoverTrigger render={<Button variant="secondary" />}>Open Popover</PopoverTrigger>
        <PopoverContent>
          <Text>Anchored frosted optical glass popover with instant frame-0 refraction.</Text>
        </PopoverContent>
      </Popover>
    ),
  },
  {
    slug: 'hover-card',
    name: 'HoverCard',
    render: () => (
      <HoverCard>
        <HoverCardTrigger render={<Button variant="secondary" />}>Hover Preview</HoverCardTrigger>
        <HoverCardContent>
          <Text variant="label">Monolith Core</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Zero-dependency geometry, OKLCH color, and motion math.</Text>
        </HoverCardContent>
      </HoverCard>
    ),
  },
  {
    slug: 'dropdown-menu',
    name: 'DropdownMenu',
    render: () => (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="secondary" />}>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem shortcut="⌘C">Duplicate</DropdownMenuItem>
          <DropdownMenuItem shortcut="⌘E">Edit</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  },
  {
    slug: 'context-menu',
    name: 'ContextMenu',
    render: () => (
      <ContextMenu>
        <ContextMenuTrigger>
          <Surface
            tier={2}
            bordered
            style={{
              cursor: 'context-menu',
              paddingInline: 'var(--space-block)',
              paddingBlock: 'var(--space-loose)',
              fontSize: 'var(--text-label)',
              color: 'var(--ink-secondary)',
            }}
          >
            Right-click inside this surface
          </Surface>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Inspect Geometry</ContextMenuItem>
          <ContextMenuItem>Copy Selector</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem destructive>Remove</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    ),
  },
  {
    slug: 'tooltip',
    name: 'Tooltip',
    render: () => (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={<Button variant="secondary" />}>Hover or Focus Me</TooltipTrigger>
          <TooltipContent>Frosted optical glass hint · 160ms</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
  },

  // Wave 6 — Data & Feedback (22)
  {
    slug: 'data-table',
    name: 'DataTable',
    render: () => (
      <div style={{ width: '100%' }}>
        <DataTable columns={SAMPLE_COLUMNS} data={SAMPLE_ROWS} getRowId={(r) => r.id} searchable selectable />
      </div>
    ),
  },
  {
    slug: 'tree-view',
    name: 'TreeView',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <TreeView items={SAMPLE_TREE} defaultExpandedIds={['packages', 'core']} />
      </div>
    ),
  },
  {
    slug: 'property-inspector',
    name: 'PropertyInspector',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <PropertyInspector
          title="Selected Surface"
          sections={[
            {
              id: 'geom',
              title: 'Geometry',
              items: [
                { id: 'm', label: 'Base (M)', value: '60', unit: 'px', mono: true },
                { id: 'n', label: 'Exponent (n)', value: '3.0', mono: true },
                { id: 'gamma', label: 'Gamma (γ)', value: '1.41975', mono: true },
              ],
            },
          ]}
        />
      </div>
    ),
  },
  {
    slug: 'stat',
    name: 'Stat',
    render: () => (
      <div className="harness-grid-2" style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <Stat label="Corner Cap" value="M = 60" delta="n = 3" trend="up" />
        <Stat label="Contrast" value="Lc 96.1" delta="APCA W3" trend="up" />
      </div>
    ),
  },
  {
    slug: 'avatar',
    name: 'Avatar & AvatarGroup',
    render: () => (
      <AvatarGroup>
        <Avatar fallback="AL" />
        <Avatar fallback="MN" />
        <Avatar fallback="UI" />
      </AvatarGroup>
    ),
  },
  {
    slug: 'timeline',
    name: 'Timeline',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <Timeline
          items={[
            { id: '1', title: 'Core Mathematics', timestamp: 'Complete', status: 'success' },
            { id: '2', title: 'Optical Glass', timestamp: 'Complete', status: 'success' },
            { id: '3', title: 'Component Coverage', timestamp: 'Active', status: 'accent' },
          ]}
        />
      </div>
    ),
  },
  {
    slug: 'code-block',
    name: 'CodeBlock',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-md)' }}>
        <CodeBlock
          title="geometry.ts"
          language="ts"
          icon={<FileText size={12} aria-hidden="true" />}
          showLineNumbers
          code={`import { cornerRadius, innerCornerRadius } from '@mozole/monolith/core';\nconst outer = cornerRadius(240, 0, 'editorial'); // 40.00px\nconst inner = innerCornerRadius(240, 12, 'editorial', 1); // 21.96px`}
        />
      </div>
    ),
  },
  {
    slug: 'kbd',
    name: 'Kbd',
    render: () => (
      <Cluster level={1}>
        <Kbd>⌘</Kbd>
        <Kbd>Shift</Kbd>
        <Kbd>K</Kbd>
      </Cluster>
    ),
  },
  {
    slug: 'alert',
    name: 'Alert',
    render: () => (
      <Stack level={2} style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <Alert variant="info" title="Formula active" description="Superellipse corners scale automatically with layout dimensions." />
        <Alert variant="success" title="Audit verified" description="All specification gates passed cleanly." />
      </Stack>
    ),
  },
  {
    slug: 'toast',
    name: 'Toast',
    render: () => (
      <ToastProvider>
        <ToastFixtureInner />
      </ToastProvider>
    ),
  },
  {
    slug: 'progress',
    name: 'Progress',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Progress value={72} label="Verification Progress" showValue />
      </div>
    ),
  },
  {
    slug: 'spinner',
    name: 'Spinner',
    render: () => (
      <Cluster level={2}>
        <Spinner size="sm" />
        <Spinner size="md" />
        <Spinner size="lg" />
      </Cluster>
    ),
  },
  {
    slug: 'skeleton',
    name: 'Skeleton',
    render: () => (
      <Stack level={2} style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Skeleton height={20} width="50%" />
        <Skeleton height={16} width="100%" />
        <Skeleton height={16} width="80%" />
      </Stack>
    ),
  },
  {
    slug: 'empty-state',
    name: 'EmptyState',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <EmptyState
          icon={<Sparkles size={20} />}
          heading="No snapshots yet"
          description="Create your first token snapshot to track geometry and contrast across releases."
          action={<Button size="sm" variant="primary">Create Snapshot</Button>}
        />
      </div>
    ),
  },
  {
    slug: 'accordion',
    name: 'Accordion',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <Accordion defaultValue={['q1']}>
          <AccordionItem value="q1">
            <AccordionTrigger>Why cubic superellipses (n = 3)?</AccordionTrigger>
            <AccordionPanel>
              Curvature starts linearly from zero along straight edges, eliminating the optical notch of circular radii.
            </AccordionPanel>
          </AccordionItem>
          <AccordionItem value="q2">
            <AccordionTrigger>How does concentric nesting account for borders?</AccordionTrigger>
            <AccordionPanel>
              Inner radii subtract both the outer border width b and γ · P along the 45-degree corner diagonal.
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
    ),
  },
  {
    slug: 'collapsible',
    name: 'Collapsible',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
        <Collapsible defaultOpen>
          <CollapsibleTrigger>Show token breakdown</CollapsibleTrigger>
          <CollapsiblePanel>
            <div style={{ paddingTop: 'var(--space-sibling)' }}>
              <Text variant="muted">Base M = 60px, γ = 1.41975, fluid range 360px to 1440px.</Text>
            </div>
          </CollapsiblePanel>
        </Collapsible>
      </div>
    ),
  },
  {
    slug: 'stepper',
    name: 'Stepper',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-md)' }}>
        <Stepper
          activeStep={1}
          steps={[
            { id: '1', label: 'Core', description: '@mozole/monolith/core' },
            { id: '2', label: 'Components', description: '70 pieces' },
            { id: '3', label: 'Release', description: 'Verified' },
          ]}
        />
      </div>
    ),
  },
  {
    slug: 'carousel',
    name: 'Carousel',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <Carousel
          slides={[
            { id: 's1', content: <Surface tier={3} style={{ paddingInline: 'var(--space-block)', paddingBlock: 'var(--space-gutter)', textAlign: 'center' }}><Text>Slide 1 · Editorial Curvature</Text></Surface> },
            { id: 's2', content: <Surface tier={3} style={{ paddingInline: 'var(--space-block)', paddingBlock: 'var(--space-gutter)', textAlign: 'center' }}><Text>Slide 2 · Dense Workspaces</Text></Surface> },
            { id: 's3', content: <Surface tier={3} style={{ paddingInline: 'var(--space-block)', paddingBlock: 'var(--space-gutter)', textAlign: 'center' }}><Text>Slide 3 · Optical Glass</Text></Surface> },
          ]}
        />
      </div>
    ),
  },
  {
    slug: 'scroll-area',
    name: 'ScrollArea',
    render: () => (
      <ScrollArea style={{ height: 144, width: '100%', maxWidth: 'var(--panel-picker-max)', border: '1px solid var(--border-subtle)', background: 'var(--surface-2)' }}>
        <Stack level={1} style={{ paddingInline: 'var(--space-block)', paddingBlock: 'var(--space-loose)' }}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} style={{ fontSize: 'var(--text-label)', color: 'var(--ink-secondary)' }}>
              Scrollable item {i + 1} · track inset by cornerClearance(R)
            </div>
          ))}
        </Stack>
      </ScrollArea>
    ),
  },
  {
    slug: 'resizable-panel',
    name: 'ResizablePanel',
    render: () => (
      <ResizableGroup style={{ height: 144, width: '100%', maxWidth: 'var(--panel-dialog-md)' }}>
        <ResizablePanel index={0} style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Left Pane</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Drag handle or use arrow keys.</Text>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel index={1} style={{ padding: 'var(--space-loose)' }}>
          <Text variant="label">Right Pane</Text>
          <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>Clamped cleanly within bounds.</Text>
        </ResizablePanel>
      </ResizableGroup>
    ),
  },
  {
    slug: 'media-frame',
    name: 'MediaFrame',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-dialog-sm)' }}>
        <MediaFrame aspectRatio="16/9" caption="n=3 superellipse clip with banding-free C2 caption scrim">
          <div
            style={{
              height: '100%',
              width: '100%',
              background:
                'linear-gradient(135deg, var(--color-accent-600), var(--color-dark-2) 60%, var(--color-accent-300))',
            }}
          />
        </MediaFrame>
      </div>
    ),
  },
  {
    slug: 'scrim',
    name: 'Scrim',
    render: () => (
      <MeasuredShape
        fallbackShortSide={128}
        safePadding="xy"
        style={{
          position: 'relative',
          display: 'flex',
          height: 128,
          width: '100%',
          maxWidth: 'var(--panel-dialog-sm)',
          alignItems: 'flex-end',
          overflow: 'hidden',
          background: 'var(--surface-1)',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(135deg, var(--color-accent-400), var(--color-accent-700))',
          }}
        />
        <Scrim direction="top" />
        <span style={{ position: 'relative', zIndex: 10, fontSize: 'var(--type-base)', fontWeight: 500, color: 'var(--ink-primary)' }}>
          9-stop C2 smootherstep scrim eliminates Mach banding
        </span>
      </MeasuredShape>
    ),
  },
  // Additional primitives (7)
  {
    slug: 'link',
    name: 'Link',
    render: () => (
      <Cluster level={1}>
        <Link href="#components/link">Internal specification</Link>
        <Link href="https://example.com" external variant="subtle">External reference</Link>
      </Cluster>
    ),
  },
  {
    slug: 'visually-hidden',
    name: 'VisuallyHidden',
    render: () => (
      <Surface tier={2} bordered padding="md">
        <Text variant="muted">Screen-reader announcement attached below.</Text>
        <VisuallyHidden>Accessible screen-reader-only summary</VisuallyHidden>
      </Surface>
    ),
  },
  {
    slug: 'password-input',
    name: 'PasswordInput',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>API Secret</FieldLabel>
          <PasswordInput defaultValue="monolith-secret" />
        </Field>
      </div>
    ),
  },
  {
    slug: 'multi-select',
    name: 'MultiSelect',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>Target platforms</FieldLabel>
          <MultiSelect
            defaultValue={['web', 'ios']}
            options={[
              { value: 'web', label: 'Web' },
              { value: 'ios', label: 'iOS' },
              { value: 'android', label: 'Android' },
            ]}
            ariaLabel="Target platforms"
          />
        </Field>
      </div>
    ),
  },
  {
    slug: 'time-picker',
    name: 'TimePicker',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--panel-popover)' }}>
        <Field>
          <FieldLabel>Maintenance window</FieldLabel>
          <TimePicker defaultValue="09:30" clearable aria-label="Maintenance window" />
        </Field>
      </div>
    ),
  },
  {
    slug: 'banner',
    name: 'Banner',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <Banner variant="info" dismissible>
          Token registry synchronized across all 77 components.
        </Banner>
      </div>
    ),
  },
  {
    slug: 'app-shell',
    name: 'AppShell',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)', border: '1px solid var(--border-subtle)' }}>
        <AppShell
          header={
            <Surface tier={2} padding="md" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-tight)' }}>
              <MonolithMark size={15} />
              <MonolithWordmark height={13} />
            </Surface>
          }
          sidebar={<Surface tier={2} padding="md"><Text variant="muted">Nav Rail</Text></Surface>}
          footer={<Surface tier={2} padding="md"><Text variant="muted">Status Bar</Text></Surface>}
        >
          <Surface tier={1} padding="md">
            <Text variant="body">Primary application landmark content.</Text>
          </Surface>
        </AppShell>
      </div>
    ),
  },
  // Wave 7 — Data Visualization (4) + tile-strip (belongs to Wave 1 in docs)
  {
    slug: 'bar-chart',
    name: 'BarChart',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <BarChart
          title="Quarterly Release Velocity"
          summary="Delivered components grew from 60 in Q1 to 81 in Q3 with a zero-anchored baseline."
          data={[
            { label: 'Q1', value: 60 },
            { label: 'Q2', value: 72 },
            { label: 'Q3', value: 81 },
          ]}
          height={210}
        />
      </div>
    ),
  },
  {
    slug: 'line-chart',
    name: 'LineChart',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <LineChart
          title="Latency vs Throughput"
          summary="Throughput scaled from 120 to 210 while baseline overhead stayed bounded."
          series={[
            {
              id: 'throughput',
              label: 'Throughput',
              data: [
                { label: 'Jan', value: 120 },
                { label: 'Feb', value: 155 },
                { label: 'Mar', value: 185 },
                { label: 'Apr', value: 210 },
              ],
            },
            {
              id: 'overhead',
              label: 'Overhead',
              data: [
                { label: 'Jan', value: 42 },
                { label: 'Feb', value: 48 },
                { label: 'Mar', value: 51 },
                { label: 'Apr', value: 55 },
              ],
            },
          ]}
          height={220}
        />
      </div>
    ),
  },
  {
    slug: 'area-chart',
    name: 'AreaChart',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <AreaChart
          title="Cumulative Token Coverage"
          summary="Audited surface coverage expanded steadily from 70% to 100%."
          series={[
            {
              id: 'coverage',
              label: 'Coverage',
              data: [
                { label: 'W1', value: 70 },
                { label: 'W2', value: 84 },
                { label: 'W3', value: 93 },
                { label: 'W4', value: 100 },
              ],
            },
          ]}
          height={210}
        />
      </div>
    ),
  },
  {
    slug: 'sparkline',
    name: 'Sparkline',
    render: () => (
      <Surface tier={2} bordered padding="md">
        <Cluster level={2}>
          <Text variant="label">Frame Budget</Text>
          <Sparkline
            data={[14.2, 13.8, 12.9, 11.4, 10.8, 9.6]}
            label="Frame render duration trend"
            value="9.6 ms"
          />
        </Cluster>
      </Surface>
    ),
  },
  {
    slug: 'tile-strip',
    name: 'TileStrip',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-max)' }}>
        <TileStrip columns={6}>
          <TileStripItem>Identity</TileStripItem>
          <TileStripItem>Expression</TileStripItem>
          <TileStripItem>Access</TileStripItem>
          <TileStripItem>Equity</TileStripItem>
          <TileStripItem>Autonomy</TileStripItem>
          <TileStripItem>Human</TileStripItem>
        </TileStrip>
      </div>
    ),
  },
  // Cluster 2-B — Scroll-Linked & Continuous Stream (3)
  {
    slug: 'marquee',
    name: 'Marquee',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <Marquee direction="forward" durationSec={40} fadeEdges showControls>
          <Surface tier={2} bordered padding="md"><Text variant="label">North</Text></Surface>
          <Surface tier={2} bordered padding="md"><Text variant="label">Meridian</Text></Surface>
          <Surface tier={2} bordered padding="md"><Text variant="label">Quarry</Text></Surface>
          <Surface tier={2} bordered padding="md"><Text variant="label">Vellum</Text></Surface>
        </Marquee>
      </div>
    ),
  },
  {
    slug: 'scroll-stage',
    name: 'ScrollStage',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <ScrollStage runwayVh={120}>
          {(progress) => (
            <Surface tier={2} bordered padding="md">
              <Text variant="label">Scroll Stage Progress: {Math.round(progress * 100)}%</Text>
            </Surface>
          )}
        </ScrollStage>
      </div>
    ),
  },
  {
    slug: 'scroll-track',
    name: 'ScrollTrack',
    render: () => (
      <div style={{ width: '100%', maxWidth: 'var(--measure-min)' }}>
        <ScrollTrack showProgress aria-label="Workflow steps">
          <ScrollTrackItem>
            <Card padding="md">
              <Text variant="label">01 Discovery</Text>
            </Card>
          </ScrollTrackItem>
          <ScrollTrackItem>
            <Card padding="md">
              <Text variant="label">02 Strategy</Text>
            </Card>
          </ScrollTrackItem>
          <ScrollTrackItem>
            <Card padding="md">
              <Text variant="label">03 Delivery</Text>
            </Card>
          </ScrollTrackItem>
        </ScrollTrack>
      </div>
    ),
  },
];

export const COMPONENT_FIXTURE_MAP = new Map(COMPONENT_FIXTURES.map((f) => [f.slug, f]));
