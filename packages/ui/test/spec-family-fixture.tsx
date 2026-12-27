import { createRoot } from 'react-dom/client';
import { useState, useSyncExternalStore } from 'react';
import {
  Accordion, AccordionItem, AccordionPanel, AccordionTrigger,
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
  Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, Calendar, Card, CardBody, Carousel, Checkbox, CodeBlock, Collapsible, CollapsiblePanel, CollapsibleTrigger,
  Combobox, CommandPalette, ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSub, ContextMenuSubTrigger, ContextMenuTrigger,
  DataTable, DatePicker, DateRangePicker,
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
  Drawer, DrawerClose, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuTrigger,
  Field, FieldDescription, FieldError, FieldLabel,
  GlassSurface, Heading, IconButton, Input, InputGroup, InputOTP, MediaFrame,
  Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarSub, MenubarSubContent, MenubarSubTrigger, MenubarTrigger,
  MonolithProvider, NumberField, Pagination,
  Popover, PopoverContent, PopoverTrigger,
  Progress, RadioGroup, RadioItem, ResizableGroup, ResizableHandle, ResizablePanel,
  ScrollArea, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  Skeleton, Slider, Spinner, SplitButton, Stat, Switch,
  Tabs, TabsContent, TabsList, TabsTrigger, TagInput, Text, Textarea, Toggle,
  Toolbar, ToolbarButton, TreeView,
} from '../src/index.ts';

const OPTIONS = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
  { value: 'gamma', label: 'Gamma' },
] as const;

const TREE_ITEMS = [
  {
    id: 'root-a',
    label: 'Workspace',
    children: [
      { id: 'child-1', label: 'Hidden Leaf 1' },
      { id: 'child-2', label: 'Hidden Leaf 2' },
    ],
  },
  { id: 'root-b', label: 'Archive' },
] as const;

const CAROUSEL_SLIDES = [
  { id: 's1', content: <div>Slide One</div> },
  { id: 's2', content: <div>Slide Two</div> },
  { id: 's3', content: <div>Slide Three</div> },
] as const;

function FormsRestHover() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 320px)', gap: 24, padding: 32 }}>
      <div data-probe="input"><Input aria-label="Text input" placeholder="Name" /></div>
      <div data-probe="textarea"><Textarea aria-label="Notes" placeholder="Notes" /></div>
      <div data-probe="select">
        <Select defaultValue="alpha">
          <SelectTrigger aria-label="Choose option"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="alpha">Alpha</SelectItem>
            <SelectItem value="beta">Beta</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div data-probe="combobox"><Combobox ariaLabel="Search option" options={OPTIONS} placeholder="Pick" /></div>
      <div data-probe="checkbox"><Checkbox label="Accept terms" /></div>
      <div data-probe="radio"><RadioGroup defaultValue="a"><RadioItem value="a" label="Choice A" /><RadioItem value="b" label="Choice B" /></RadioGroup></div>
      <div data-probe="input-group"><InputGroup leading={<span>$</span>}><Input aria-label="Amount" /></InputGroup></div>
      <div data-probe="number-field"><NumberField defaultValue={10} inputAriaLabel="Quantity" /></div>
      <div data-probe="date-picker"><DatePicker aria-label="Start date" /></div>
      <div data-probe="date-range-picker"><DateRangePicker aria-label="Date range" /></div>
      <div data-probe="input-otp"><InputOTP length={4} aria-label="Verification code" /></div>
    </div>
  );
}

function FormsInvalid({ initialError }: { initialError: boolean }) {
  const [err, setErr] = useState(initialError);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 340px)', gap: 24, padding: 32 }}>
      <button id="toggle-invalid" type="button" onClick={() => setErr((v) => !v)}>Toggle Invalid</button>
      <div data-probe="input"><Input aria-label="Invalid input" invalid={err} /></div>
      <div data-probe="textarea"><Textarea aria-label="Invalid textarea" invalid={err} /></div>
      <div data-probe="select">
        <Select defaultValue="alpha">
          <SelectTrigger aria-label="Invalid select" invalid={err}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="alpha">Alpha</SelectItem>
            <SelectItem value="beta">Beta</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div data-probe="combobox"><Combobox ariaLabel="Invalid combobox" options={OPTIONS} invalid={err} /></div>
      <div data-probe="checkbox"><Checkbox label="Invalid checkbox" invalid={err} /></div>
      <div data-probe="input-group"><InputGroup invalid={err} leading={<span>@</span>}><Input aria-label="Invalid grouped input" invalid={err} /></InputGroup></div>
      <div data-probe="number-field"><NumberField defaultValue={5} invalid={err} inputAriaLabel="Invalid number" /></div>
      <div data-probe="date-picker"><DatePicker aria-label="Invalid date" invalid={err} /></div>
      <div data-probe="date-range-picker"><DateRangePicker aria-label="Invalid date range" invalid={err} /></div>
      <div data-probe="input-otp"><InputOTP length={4} aria-label="Invalid OTP" invalid={err} /></div>
      <div data-probe="tag-input"><TagInput aria-label="Invalid tags" defaultValue={['core']} invalid={err} /></div>
      <div data-probe="field-input">
        <Field invalid={err}>
          <FieldLabel>Account Email</FieldLabel>
          <Input invalid={err} />
          <FieldDescription>Work address</FieldDescription>
          {err && <FieldError>Enter a valid email address.</FieldError>}
        </Field>
      </div>
    </div>
  );
}

function Pressables() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, padding: 32, alignItems: 'center' }}>
      <Button data-press="button-primary" variant="primary">Primary</Button>
      <Button data-press="button-secondary" variant="secondary">Secondary</Button>
      <Button data-press="button-ghost" variant="ghost">Ghost</Button>
      <Button data-press="button-danger" variant="destructive">Delete</Button>
      <IconButton data-press="icon-button-xs" size="xs" aria-label="Add small">+</IconButton>
      <IconButton data-press="icon-button-md" size="md" aria-label="Add medium">+</IconButton>
      <Toggle data-press="toggle-default" variant="default">Bold</Toggle>
      <Toggle data-press="toggle-outline" variant="outline">Italic</Toggle>
      <Toggle data-press="toggle-subtle" variant="subtle">Mono</Toggle>
      <div data-press-host="pagination"><Pagination page={2} totalPages={5} /></div>
      <Tabs defaultValue="t1">
        <TabsList>
          <TabsTrigger data-press="tabs-trigger" value="t1">Tab One</TabsTrigger>
          <TabsTrigger value="t2">Tab Two</TabsTrigger>
        </TabsList>
        <TabsContent value="t1">One</TabsContent>
        <TabsContent value="t2">Two</TabsContent>
      </Tabs>
      <div data-press-host="split-button">
        <SplitButton label="Deploy" items={[{ id: 'stage', label: 'Stage' }]} />
      </div>
      <Toolbar aria-label="Editor">
        <ToolbarButton data-press="toolbar-button">Align</ToolbarButton>
      </Toolbar>
      <div data-press-host="number-field"><NumberField defaultValue={3} inputAriaLabel="Stepper" /></div>
      <div data-press-host="carousel" style={{ width: 320 }}><Carousel slides={CAROUSEL_SLIDES} /></div>
      <div data-press-host="accordion">
        <Accordion>
          <AccordionItem value="a1">
            <AccordionTrigger>Section</AccordionTrigger>
            <AccordionPanel>Body</AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
      <div data-press-host="collapsible">
        <Collapsible>
          <CollapsibleTrigger>More</CollapsibleTrigger>
          <CollapsiblePanel>Extra</CollapsiblePanel>
        </Collapsible>
      </div>
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger data-press="menubar-trigger">File</MenubarTrigger>
          <MenubarContent><MenubarItem>New</MenubarItem></MenubarContent>
        </MenubarMenu>
      </Menubar>
    </div>
  );
}

function Disclosures() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, padding: 48, alignItems: 'center' }}>
      <Popover>
        <PopoverTrigger data-open-trigger="popover">Open Popover</PopoverTrigger>
        <PopoverContent>Popover body</PopoverContent>
      </Popover>
      <Select defaultValue="alpha">
        <SelectTrigger data-open-trigger="select" aria-label="Select trigger"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="alpha">Alpha</SelectItem><SelectItem value="beta">Beta</SelectItem></SelectContent>
      </Select>
      <div data-open-wrap="date-picker"><DatePicker aria-label="Date trigger" /></div>
      <div data-open-wrap="date-range-picker"><DateRangePicker aria-label="Range trigger" /></div>
      <DropdownMenu>
        <DropdownMenuTrigger data-open-trigger="dropdown">Actions</DropdownMenuTrigger>
        <DropdownMenuContent><DropdownMenuItem>Inspect</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger data-open-trigger="menubar">Edit</MenubarTrigger>
          <MenubarContent><MenubarItem>Copy</MenubarItem></MenubarContent>
        </MenubarMenu>
      </Menubar>
    </div>
  );
}

function CompoundStates() {
  const [disabledClicks, setDisabledClicks] = useState(0);
  const [pendingClicks, setPendingClicks] = useState(0);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 32 }}>
      <div id="disabled-count">{disabledClicks}</div>
      <div id="pending-count">{pendingClicks}</div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Button id="dis-btn" disabled onClick={() => setDisabledClicks((c) => c + 1)}>Disabled Button</Button>
        <IconButton id="dis-icon" disabled aria-label="Disabled Icon" onClick={() => setDisabledClicks((c) => c + 1)}>+</IconButton>
        <Toggle id="dis-toggle" disabled onClick={() => setDisabledClicks((c) => c + 1)}>Disabled Toggle</Toggle>
        <Checkbox id="dis-check" disabled label="Disabled Checkbox" onCheckedChange={() => setDisabledClicks((c) => c + 1)} />
        <Switch id="dis-switch" disabled label="Disabled Switch" onCheckedChange={() => setDisabledClicks((c) => c + 1)} />
        <Button id="pend-btn" loading onClick={() => setPendingClicks((c) => c + 1)}>Saving</Button>
        <IconButton id="pend-icon" loading aria-label="Saving Icon" onClick={() => setPendingClicks((c) => c + 1)}>+</IconButton>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <Toggle id="sel-toggle" defaultPressed>Selected Toggle</Toggle>
        <Badge id="passive-badge">Status</Badge>
        <div id="persist-check-wrap"><Checkbox label="Persist Check" /></div>
        <div id="persist-switch-wrap"><Switch label="Persist Switch" /></div>
        <Toggle id="persist-toggle">Persist Toggle</Toggle>
      </div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <Select defaultValue="alpha">
          <SelectTrigger id="inv-open-select" invalid aria-label="Invalid Open Select"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="alpha">Alpha</SelectItem><SelectItem value="beta">Beta</SelectItem></SelectContent>
        </Select>
        <div id="inv-open-date"><DatePicker invalid aria-label="Invalid Open Date" /></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 320px)', gap: 20 }}>
        <div data-composite="input-group"><InputGroup leading={<span>#</span>}><Input aria-label="Grouped" /></InputGroup></div>
        <div data-composite="number-field"><NumberField defaultValue={7} inputAriaLabel="Numeric" /></div>
        <div data-composite="combobox"><Combobox ariaLabel="Combo" options={OPTIONS} /></div>
        <div data-composite="tag-input"><TagInput aria-label="Tags" defaultValue={['alpha']} /></div>
      </div>
    </div>
  );
}

function ControlTypography() {
  return (
    <div id="type-container" className="monolith-container" style={{ width: 360, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button data-type-ctrl="button-sm" size="sm">Button SM</Button>
        <Button data-type-ctrl="button-md" size="md">Button MD</Button>
        <Button data-type-ctrl="button-lg" size="lg">Button LG</Button>
        <Toggle data-type-ctrl="toggle-sm" size="sm">Toggle SM</Toggle>
        <Toggle data-type-ctrl="toggle-md" size="md">Toggle MD</Toggle>
        <Toggle data-type-ctrl="toggle-lg" size="lg">Toggle LG</Toggle>
        <Badge data-type-ctrl="badge">Label</Badge>
      </div>
      <Input data-type-ctrl="input-sm" data-height-ctrl="input-sm" size="sm" defaultValue="Small" aria-label="Input sm" />
      <Input data-type-ctrl="input-md" data-height-ctrl="input-md" size="md" defaultValue="Medium" aria-label="Input md" />
      <Input data-type-ctrl="input-lg" data-height-ctrl="input-lg" size="lg" defaultValue="Large" aria-label="Input lg" />
      <Select defaultValue="alpha">
        <SelectTrigger data-type-ctrl="select-md" data-height-ctrl="select-md" size="md" aria-label="Select md"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="alpha">Alpha</SelectItem></SelectContent>
      </Select>
      <Combobox ariaLabel="Combo md" size="md" options={OPTIONS} defaultValue="alpha" />
      <NumberField size="md" defaultValue={42} inputAriaLabel="Num md" />
      <DatePicker aria-label="Date md" />
      <Tabs defaultValue="a">
        <TabsList><TabsTrigger data-type-ctrl="tabs-trigger" value="a">Overview</TabsTrigger></TabsList>
        <TabsContent value="a">Panel</TabsContent>
      </Tabs>
      <Pagination page={2} totalPages={5} />
    </div>
  );
}

function RtlAndI18n() {
  return (
    <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div id="rtl-breadcrumb">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem><BreadcrumbLink href="#a">Home</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>Settings</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div id="rtl-pagination"><Pagination page={4} totalPages={9} showFirstLast /></div>
      <div id="rtl-carousel" style={{ width: 320 }}><Carousel slides={CAROUSEL_SLIDES} /></div>
      <div id="rtl-calendar"><Calendar /></div>
      <div id="rtl-tree"><TreeView items={TREE_ITEMS} /></div>
      <div id="rtl-dropdown">
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Share</DropdownMenuSubTrigger>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div id="rtl-context">
        <ContextMenu defaultOpen>
          <ContextMenuTrigger>Context Target</ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem>Inspect</ContextMenuItem>
            <ContextMenuSub>
              <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
            </ContextMenuSub>
          </ContextMenuContent>
        </ContextMenu>
      </div>
      <div id="rtl-menubar">
        <Menubar>
          <MenubarMenu defaultOpen>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarSub>
                <MenubarSubTrigger>Export</MenubarSubTrigger>
                <MenubarSubContent><MenubarItem>PDF</MenubarItem></MenubarSubContent>
              </MenubarSub>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>
      <div id="rtl-code"><CodeBlock title="demo.ts" language="ts" code="const x = 1 + 2;" /></div>
      <div id="scripts">
        <Text id="text-ar" lang="ar">مرحبا بالعالم</Text>
        <Text id="text-ja" lang="ja">日本語のテキスト</Text>
        <Text id="text-zh" lang="zh">中文排版测试</Text>
        <Heading id="heading-ar" lang="ar" step={3}>عنوان</Heading>
      </div>
      <Drawer defaultOpen modal={false}>
        <DrawerTrigger>Open Drawer</DrawerTrigger>
        <DrawerContent side="right" data-rtl-drawer="true">
          <DrawerHeader><DrawerTitle>Inspector</DrawerTitle></DrawerHeader>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function NestedDensity({ initialDensity }: { initialDensity: 'editorial' | 'dense' }) {
  const [rootDensity, setRootDensity] = useState<'editorial' | 'dense'>(initialDensity);
  return (
    <MonolithProvider theme="dark" density={rootDensity}>
      <button id="flip-density" type="button" onClick={() => setRootDensity((d) => (d === 'editorial' ? 'dense' : 'editorial'))}>
        Flip Density
      </button>
      <div id="outer-region" className="monolith-container" style={{ width: 900, padding: 0 }}>
        <div id="outer-inline-controls" style={{ display: 'flex', gap: 12 }}>
          <Button>Inline Btn</Button>
          <IconButton aria-label="Inline Icon">+</IconButton>
          <Toggle>Inline Toggle</Toggle>
          <Input aria-label="Inline Input" />
          <Badge>Inline Badge</Badge>
        </div>
        <MonolithProvider theme="dark" density="dense">
          <div id="mid-dense" className="monolith-container" style={{ width: 600, padding: 0 }}>
            <Text id="mid-text">Dense text</Text>
            <MonolithProvider theme="dark" density="editorial">
              <div id="inner-editorial" className="monolith-container" style={{ width: 360, padding: 0 }}>
                <Text id="inner-text">Editorial text</Text>
              </div>
            </MonolithProvider>
          </div>
        </MonolithProvider>
      </div>
    </MonolithProvider>
  );
}

function OverlaysFixture() {
  const [showRemovableTrigger, setShowRemovableTrigger] = useState(true);
  const [removableOpen, setRemovableOpen] = useState(false);
  return (
    <div style={{ padding: 32, minHeight: 860, position: 'relative' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Dialog>
          <DialogTrigger id="trig-dialog">Open Dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Dialog Title</DialogTitle><DialogDescription>Body</DialogDescription></DialogHeader>
            <Popover>
              <PopoverTrigger id="nested-popover-trig">Nested Popover</PopoverTrigger>
              <PopoverContent id="nested-popover-content">Nested Content</PopoverContent>
            </Popover>
            <DialogFooter><DialogClose>Close</DialogClose></DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog>
          <AlertDialogTrigger id="trig-alert">Open Alert</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Delete?</AlertDialogTitle><AlertDialogDescription>Irreversible.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Drawer>
          <DrawerTrigger id="trig-drawer">Open Drawer</DrawerTrigger>
          <DrawerContent side="right">
            <DrawerHeader><DrawerTitle>Drawer</DrawerTitle></DrawerHeader>
            <DrawerClose>Done</DrawerClose>
          </DrawerContent>
        </Drawer>

        <Popover>
          <PopoverTrigger id="trig-popover">Open Popover</PopoverTrigger>
          <PopoverContent><Button>Inside Popover</Button></PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger id="trig-dropdown">Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuItem>Item A</DropdownMenuItem></DropdownMenuContent>
        </DropdownMenu>

        <Select defaultValue="alpha">
          <SelectTrigger id="trig-select" aria-label="Overlay Select"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="alpha">Alpha</SelectItem><SelectItem value="beta">Beta</SelectItem></SelectContent>
        </Select>

        <CommandPalette items={[{ id: '1', label: 'Run Check' }]} />

        <div id="fallback-section">
          <Button id="surviving-sibling">Surviving Action</Button>
          <Dialog open={removableOpen} onOpenChange={setRemovableOpen}>
            {showRemovableTrigger && <DialogTrigger id="trig-removable">Removable Trigger</DialogTrigger>}
            <DialogContent>
              <DialogHeader><DialogTitle>Remove Trigger Test</DialogTitle></DialogHeader>
              <Button id="delete-trigger" onClick={() => setShowRemovableTrigger(false)}>Delete Trigger</Button>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Tight concentric Card hosting a Portal Popover to verify geometric isolation */}
      <div style={{ marginTop: 24, width: 220 }}>
        <Card>
          <CardBody>
            <Popover>
              <PopoverTrigger id="nested-card-popover-trig">Card Popover</PopoverTrigger>
              <PopoverContent id="nested-card-popover-content" style={{ width: 280, height: 180 }}>
                Isolated portal geometry
              </PopoverContent>
            </Popover>
          </CardBody>
        </Card>
      </div>

      {/* Bottom-right edge triggers for viewport collision / flip test */}
      <div style={{ position: 'fixed', right: 12, bottom: 12, display: 'flex', gap: 8 }}>
        <Popover>
          <PopoverTrigger id="edge-popover-trig">Edge Popover</PopoverTrigger>
          <PopoverContent id="edge-popover-content">Collision-safe popover text content</PopoverContent>
        </Popover>
        <DropdownMenu>
          <DropdownMenuTrigger id="edge-menu-trig">Edge Menu</DropdownMenuTrigger>
          <DropdownMenuContent id="edge-menu-content">
            <DropdownMenuItem>First Menu Action</DropdownMenuItem>
            <DropdownMenuItem>Second Menu Action</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function A11yInertFields() {
  return (
    <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 420 }}>
      <Accordion>
        <AccordionItem value="closed-1">
          <AccordionTrigger>Collapsed Accordion</AccordionTrigger>
          <AccordionPanel><button type="button" data-inert-probe="accordion">Hidden Accordion Btn</button></AccordionPanel>
        </AccordionItem>
      </Accordion>
      <Collapsible defaultOpen={false}>
        <CollapsibleTrigger>Collapsed Disclosure</CollapsibleTrigger>
        <CollapsiblePanel><button type="button" data-inert-probe="collapsible">Hidden Collapsible Btn</button></CollapsiblePanel>
      </Collapsible>
      <TreeView items={TREE_ITEMS} />
      <Tabs defaultValue="visible-tab">
        <TabsList>
          <TabsTrigger value="visible-tab">Visible</TabsTrigger>
          <TabsTrigger value="hidden-tab">Hidden</TabsTrigger>
        </TabsList>
        <TabsContent value="visible-tab"><button type="button">Active Tab Btn</button></TabsContent>
        <TabsContent value="hidden-tab"><button type="button" data-inert-probe="tab">Hidden Tab Btn</button></TabsContent>
      </Tabs>

      <div id="field-wiring" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field invalid data-field-probe="input">
          <FieldLabel>Username</FieldLabel>
          <Input />
          <FieldDescription>Public handle</FieldDescription>
          <FieldError>Username required</FieldError>
        </Field>
        <Field invalid data-field-probe="textarea">
          <FieldLabel>Bio</FieldLabel>
          <Textarea />
          <FieldDescription>Short summary</FieldDescription>
          <FieldError>Bio too short</FieldError>
        </Field>
        <Field invalid data-field-probe="select">
          <FieldLabel>Role</FieldLabel>
          <Select defaultValue="alpha">
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="alpha">Alpha</SelectItem></SelectContent>
          </Select>
          <FieldDescription>Workspace access</FieldDescription>
          <FieldError>Select a role</FieldError>
        </Field>
        <Field invalid data-field-probe="combobox">
          <FieldLabel>Region</FieldLabel>
          <Combobox options={OPTIONS} />
          <FieldDescription>Deployment zone</FieldDescription>
          <FieldError>Choose region</FieldError>
        </Field>
        <Field invalid data-field-probe="number">
          <FieldLabel>Seats</FieldLabel>
          <NumberField defaultValue={1} />
          <FieldDescription>Licensed seats</FieldDescription>
          <FieldError>Minimum 2 seats</FieldError>
        </Field>
        <Field invalid data-field-probe="date">
          <FieldLabel>Launch Date</FieldLabel>
          <DatePicker />
          <FieldDescription>Release day</FieldDescription>
          <FieldError>Date required</FieldError>
        </Field>
      </div>
    </div>
  );
}

function DataMediaFixture() {
  const columns = [
    { id: 'id', header: 'ID', accessor: (r: Record<string, string | number>) => r.id },
    { id: 'name', header: 'Service', accessor: (r: Record<string, string | number>) => r.name },
    { id: 'region', header: 'Region', accessor: (r: Record<string, string | number>) => r.region },
    { id: 'latency', header: 'Latency', numeric: true, accessor: (r: Record<string, string | number>) => r.latency },
    { id: 'rps', header: 'Throughput', numeric: true, accessor: (r: Record<string, string | number>) => r.rps },
    { id: 'cost', header: 'Cost', numeric: true, accessor: (r: Record<string, string | number>) => r.cost },
  ];
  const data = [
    { id: '01', name: 'Gateway Core Service', region: 'eu-central-1', latency: '14.2 ms', rps: '12,480', cost: '$420.00' },
    { id: '02', name: 'Telemetry Ingestion', region: 'us-east-1', latency: '28.9 ms', rps: '9,104', cost: '$310.50' },
  ];
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div id="scroll-probe" style={{ width: 260, height: 180 }}>
        <ScrollArea style={{ width: 260, height: 180 }}>
          <div style={{ width: 520, height: 600, padding: 16 }}>Long scrollable area</div>
        </ScrollArea>
      </div>
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ width: 240 }}><MediaFrame aspectRatio="16/9"><div /></MediaFrame></div>
        <div style={{ width: 240 }}><MediaFrame aspectRatio="4/3"><div /></MediaFrame></div>
        <div style={{ width: 240 }}><MediaFrame aspectRatio="1/1"><div /></MediaFrame></div>
        <div style={{ width: 240 }}><MediaFrame aspectRatio="3/2"><div /></MediaFrame></div>
      </div>
      <div id="narrow-table-host" style={{ width: 360 }}>
        <DataTable columns={columns} data={data} getRowId={(r) => String(r.id)} />
      </div>
      <div id="tabular-probes" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
        <Stat label="Revenue" value="$12,450.00" delta="+4.2%" />
        <Progress value={68} label="Upload" showValue />
        <Pagination page={3} totalPages={10} />
        <NumberField defaultValue={128} inputAriaLabel="Count" />
        <InputOTP length={4} defaultValue="1234" aria-label="Code" />
        <Calendar />
      </div>
    </div>
  );
}

declare global {
  interface Window {
    __setIconLoading?: (next: boolean) => void;
    __iconLoaderEvents?: Array<{ kind: 'add' | 'paint' | 'remove'; at: number }>;
  }
}

let iconLoadingState = false;
const iconLoadingListeners = new Set<() => void>();
window.__setIconLoading = (next: boolean) => {
  iconLoadingState = next;
  for (const fn of iconLoadingListeners) fn();
};

function TimeMotionFixture() {
  const loading = useSyncExternalStore(
    (cb) => {
      iconLoadingListeners.add(cb);
      return () => iconLoadingListeners.delete(cb);
    },
    () => iconLoadingState,
    () => iconLoadingState,
  );
  return (
    <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div id="icon-loader-host">
        <IconButton id="timed-icon-btn" loading={loading} aria-label="Refresh">+</IconButton>
      </div>
      <div id="skel-probe"><Skeleton style={{ width: 240, height: 32 }} /></div>
      <div id="spin-probe"><Spinner /></div>
      <div id="prog-probe"><Progress value={50} /></div>
      <GlassSurface id="glass-probe" variant="frosted" style={{ width: 240, height: 80, padding: 16 }}>
        Frosted Glass
      </GlassSurface>
      <Button id="rm-btn">Motion Button</Button>
      <Toggle id="rm-toggle">Motion Toggle</Toggle>
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">First</TabsTrigger>
          <TabsTrigger value="b">Second</TabsTrigger>
        </TabsList>
        <TabsContent value="a">A</TabsContent>
        <TabsContent value="b">B</TabsContent>
      </Tabs>
    </div>
  );
}

function KeyboardDragFixture() {
  const [sliderVal, setSliderVal] = useState(50);
  return (
    <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <ResizableGroup style={{ width: 800, height: 160 }}>
        <ResizablePanel index={0}>Left</ResizablePanel>
        <ResizableHandle index={0} />
        <ResizablePanel index={1}>Right</ResizablePanel>
      </ResizableGroup>
      <div style={{ width: 320 }}>
        <div id="slider-val">{sliderVal}</div>
        <Slider value={sliderVal} onValueChange={(v) => setSliderVal(Array.isArray(v) ? v[0] : v)} aria-label="Volume" />
      </div>
      <div style={{ width: 360 }}>
        <Carousel slides={CAROUSEL_SLIDES} />
      </div>
      <Drawer>
        <DrawerTrigger id="kb-drawer-trig">Open KB Drawer</DrawerTrigger>
        <DrawerContent side="right">
          <DrawerHeader><DrawerTitle>KB Drawer</DrawerTitle></DrawerHeader>
          <DrawerClose>Close</DrawerClose>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function SafeTriangleFixture() {
  return (
    <div style={{ padding: 64 }}>
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent style={{ width: 220 }}>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger id="sub-trigger">Export As</DropdownMenuSubTrigger>
            <DropdownMenuContent id="sub-content" side="right" style={{ width: 180 }}>
              <DropdownMenuItem>PDF Document</DropdownMenuItem>
              <DropdownMenuItem>PNG Image</DropdownMenuItem>
              <DropdownMenuItem>SVG Vector</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenuSub>
          <DropdownMenuItem id="sibling-1">Duplicate</DropdownMenuItem>
          <DropdownMenuItem id="sibling-2">Archive</DropdownMenuItem>
          <DropdownMenuItem id="sibling-3">Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function RootFixture({ name, density, theme }: { name: string; density: 'editorial' | 'dense'; theme: 'dark' | 'light' }) {
  if (name === 'nested-density') return <NestedDensity initialDensity={density} />;
  return (
    <MonolithProvider theme={theme} density={density}>
      {name === 'forms-rest-hover' && <FormsRestHover />}
      {name === 'forms-invalid' && <FormsInvalid initialError={true} />}
      {name === 'forms-invalid-toggle' && <FormsInvalid initialError={false} />}
      {name === 'pressables' && <Pressables />}
      {name === 'disclosures' && <Disclosures />}
      {name === 'compound' && <CompoundStates />}
      {name === 'control-type' && <ControlTypography />}
      {name === 'rtl-i18n' && <RtlAndI18n />}
      {name === 'overlays' && <OverlaysFixture />}
      {name === 'a11y-inert-fields' && <A11yInertFields />}
      {name === 'data-media' && <DataMediaFixture />}
      {name === 'time-motion' && <TimeMotionFixture />}
      {name === 'keyboard-drag' && <KeyboardDragFixture />}
      {name === 'safe-triangle' && <SafeTriangleFixture />}
    </MonolithProvider>
  );
}

const host = document.getElementById('root')!;
createRoot(host).render(
  <RootFixture
    name={host.dataset.fixture!}
    density={(host.dataset.density as 'editorial' | 'dense') || 'editorial'}
    theme={(host.dataset.theme as 'dark' | 'light') || 'dark'}
  />,
);
