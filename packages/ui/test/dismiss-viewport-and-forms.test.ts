import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Calendar,
  ColorPicker,
  Combobox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FloatingNav,
  FloatingNavLink,
  Input,
  InputOTP,
  MonolithProvider,
  MultiSelect,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NumberField,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sidebar,
  SidebarHeader,
  SidebarItem,
  SidebarToggle,
  SplitButton,
  Switch,
  Tabs,
  TabsContent,
  TabsIndicator,
  TabsList,
  TabsTrigger,
} from './src/index.ts';

const OPTIONS = [
  { value: 'alpha', label: 'Alpha Module' },
  { value: 'beta', label: 'Beta Module' },
  { value: 'gamma', label: 'Gamma Module' },
  { value: 'delta', label: 'Delta Module' },
  { value: 'epsilon', label: 'Epsilon Module' },
];

function StackStage() {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [comboVal, setComboVal] = React.useState('');
  const [multiVal, setMultiVal] = React.useState<string[]>(['alpha', 'beta']);

  const [remDialogOpen, setRemDialogOpen] = React.useState(false);
  const [triggerAlive, setTriggerAlive] = React.useState(true);

  const [nestedDialogOpen, setNestedDialogOpen] = React.useState(false);

  return (
    <div style={{ padding: 24, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger id="stack-dialog-trig" render={<Button>Open Stack Dialog</Button>} />
        <DialogContent id="stack-dialog-content">
          <DialogHeader>
            <DialogTitle>Nested Controls</DialogTitle>
            <DialogDescription>Escape must close only the active popup.</DialogDescription>
          </DialogHeader>
          <div id="stack-combo-host" style={{ marginTop: 12 }}>
            <Combobox
              options={OPTIONS}
              value={comboVal}
              onValueChange={setComboVal}
              placeholder="Choose combo"
            />
          </div>
          <div id="stack-multi-host" style={{ marginTop: 12 }}>
            <MultiSelect
              options={OPTIONS}
              value={multiVal}
              onValueChange={setMultiVal}
              placeholder="Choose multi"
            />
          </div>
        </DialogContent>
      </Dialog>

      <div id="removable-opener-group" style={{ display: 'flex', gap: 8 }}>
        <Button id="surviving-sibling-btn" variant="secondary">
          Sibling Action
        </Button>
        <Dialog open={remDialogOpen} onOpenChange={setRemDialogOpen}>
          {triggerAlive && (
            <DialogTrigger id="removable-dialog-trig" render={<Button>Removable Opener</Button>} />
          )}
          <DialogContent id="removable-dialog-content">
            <DialogHeader>
              <DialogTitle>Opener Removal</DialogTitle>
              <DialogDescription>Focus restores to sibling when opener vanishes.</DialogDescription>
            </DialogHeader>
            <Button
              id="remove-opener-inside-btn"
              onClick={() => setTriggerAlive(false)}
            >
              Remove Opener
            </Button>
            <Button id="close-rem-dialog-btn" onClick={() => setRemDialogOpen(false)}>
              Close Dialog
            </Button>
          </DialogContent>
        </Dialog>
      </div>

      <Dialog open={nestedDialogOpen} onOpenChange={setNestedDialogOpen}>
        <DialogTrigger id="nested-sel-dialog-trig" render={<Button>Open Nested Select</Button>} />
        <DialogContent id="nested-sel-dialog-content">
          <DialogHeader>
            <DialogTitle>Outside Dismiss Isolation</DialogTitle>
            <DialogDescription>Clicking scrim dismisses nested popup first.</DialogDescription>
          </DialogHeader>
          <div id="nested-select-host" style={{ marginTop: 12 }}>
            <Select>
              <SelectTrigger id="nested-select-trig">
                <SelectValue placeholder="Pick module" />
              </SelectTrigger>
              <SelectContent id="nested-select-content">
                <SelectItem value="a">Option A</SelectItem>
                <SelectItem value="b">Option B</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ShortViewportStage() {
  const [comboVal, setComboVal] = React.useState('');
  const [multiVal, setMultiVal] = React.useState<string[]>([]);
  return (
    <div style={{ paddingTop: 185, paddingInline: 16, minHeight: 380 }}>
      <div id="short-combo-host" style={{ marginBottom: 12 }}>
        <Combobox
          options={OPTIONS}
          value={comboVal}
          onValueChange={setComboVal}
          placeholder="Short combo"
        />
      </div>
      <div id="short-multi-host">
        <MultiSelect
          options={OPTIONS}
          value={multiVal}
          onValueChange={setMultiVal}
          placeholder="Short multi"
        />
      </div>
    </div>
  );
}

function OverridesDirStage({ rootDir }: { rootDir: 'ltr' | 'rtl' }) {
  return (
    <div dir={rootDir} style={{ padding: 24, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      <Popover>
        <PopoverTrigger id="pop-p0-trig">Popover p-0</PopoverTrigger>
        <PopoverContent id="pop-p0-content" className="p-0">
          Zeroed popover
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger id="pop-p24-trig">Popover p24</PopoverTrigger>
        <PopoverContent id="pop-p24-content" style={{ padding: 24 }}>
          Custom padded popover
        </PopoverContent>
      </Popover>

      <Select>
        <SelectTrigger id="sel-p0-trig" aria-label="Zeroed select">
          <SelectValue placeholder="Zeroed select" />
        </SelectTrigger>
        <SelectContent id="sel-p0-content" className="p-0">
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>

      <Select>
        <SelectTrigger id="sel-dir-trig" aria-label="Directional select">
          <SelectValue placeholder="Dir select" />
        </SelectTrigger>
        <SelectContent id="sel-dir-content" dir={rootDir === 'ltr' ? 'rtl' : 'ltr'}>
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>

      <Dialog>
        <DialogTrigger id="dlg-p0-trig" render={<Button>Dialog p-0</Button>} />
        <DialogContent
          id="dlg-p0-content"
          className="p-0"
          dir={rootDir === 'ltr' ? 'rtl' : 'ltr'}
        >
          <DialogHeader>
            <DialogTitle>Zero Padding Dialog</DialogTitle>
            <DialogDescription>Tests className p-0 and explicit dir override.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <AlertDialog>
        <AlertDialogTrigger id="adlg-p0-trig" render={<Button>Alert p-0</Button>} />
        <AlertDialogContent
          id="adlg-p0-content"
          className="p-0"
          dir={rootDir === 'ltr' ? 'rtl' : 'ltr'}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Zero Alert</AlertDialogTitle>
            <AlertDialogDescription>Alert padding and dir check.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Drawer>
        <DrawerTrigger id="drw-p0-trig" render={<Button>Drawer p-0</Button>} />
        <DrawerContent id="drw-p0-content" className="p-0">
          <DrawerHeader>
            <DrawerTitle>Drawer Shell</DrawerTitle>
            <DrawerDescription>Zero padding and drag threshold check.</DrawerDescription>
          </DrawerHeader>
          <div id="drw-body" style={{ height: 120 }}>Body</div>
        </DrawerContent>
      </Drawer>

      <div id="split-p0-host">
        <SplitButton
          label="Action"
          menuAriaLabel="Split options"
          popupClassName="p-0"
          items={[
            { id: 'a', label: 'Alpha' },
            { id: 'b', label: 'Beta' },
          ]}
        />
      </div>
    </div>
  );
}

function MobileTouchStage() {
  const [pageEd, setPageEd] = React.useState(1);
  const [pageDense, setPageDense] = React.useState(1);
  const [calBoxWidth, setCalBoxWidth] = React.useState(360);
  const [calHidden, setCalHidden] = React.useState(true);

  return (
    <div style={{ paddingBlock: 16 }}>
      <div id="pg-ed-host" style={{ paddingInline: 16, marginBottom: 16 }}>
        <Pagination
          totalPages={12}
          page={pageEd}
          onPageChange={setPageEd}
          showFirstLast
        />
      </div>

      <MonolithProvider theme="dark" density="dense">
        <div id="pg-dense-host" style={{ paddingInline: 16, marginBottom: 16 }}>
          <Pagination
            totalPages={12}
            page={pageDense}
            onPageChange={setPageDense}
            showFirstLast
          />
        </div>
      </MonolithProvider>

      <div style={{ paddingInline: 16, marginBottom: 8, display: 'flex', gap: 8 }}>
        <Button id="resize-cal-309" onClick={() => setCalBoxWidth(309)}>
          Resize 309
        </Button>
        <Button
          id="reveal-cal-309"
          onClick={() => {
            setCalBoxWidth(309);
            setCalHidden(false);
          }}
        >
          Reveal 309
        </Button>
      </div>

      <div id="cal-resize-host" style={{ width: calBoxWidth, overflow: 'hidden' }}>
        <Calendar defaultValue={new Date(2026, 3, 15)} />
      </div>

      <div
        id="cal-hidden-host"
        style={{ width: calBoxWidth, display: calHidden ? 'none' : 'block', marginTop: 12 }}
      >
        <Calendar defaultValue={new Date(2026, 3, 15)} />
      </div>
    </div>
  );
}

function FormsA11yStage() {
  const [colorChangeCount, setColorChangeCount] = React.useState(0);
  const [multiVal, setMultiVal] = React.useState<string[]>(['alpha', 'beta', 'gamma']);
  const [comboVal, setComboVal] = React.useState('');
  const [comboLoading, setComboLoading] = React.useState(true);

  return (
    <div style={{ padding: 24, display: 'grid', gap: 20, maxWidth: 460 }}>
      <div>
        <span id="color-change-count">{colorChangeCount}</span>
        <Field invalid>
          <FieldLabel>Accent color</FieldLabel>
          <ColorPicker
            defaultValue="#22c55e"
            onChange={() => setColorChangeCount((c) => c + 1)}
          />
          <FieldDescription>Pick a vivid hex value</FieldDescription>
          <FieldError>Contrast too low</FieldError>
        </Field>
      </div>

      <Field invalid>
        <FieldLabel>Verification code</FieldLabel>
        <InputOTP length={4} defaultValue="12" />
        <FieldDescription>Enter the 4 digits</FieldDescription>
        <FieldError>Invalid code</FieldError>
      </Field>

      <div id="forms-multi-host">
        <MultiSelect
          options={OPTIONS}
          value={multiVal}
          onValueChange={setMultiVal}
          placeholder="Chips"
        />
      </div>

      <div id="forms-combo-host">
        <Button id="toggle-combo-loading" onClick={() => setComboLoading((v) => !v)}>
          Toggle Loading
        </Button>
        <Combobox
          options={OPTIONS}
          value={comboVal}
          onValueChange={setComboVal}
          loading={comboLoading}
          loadingMessage="Fetching results..."
          placeholder="Search modules"
        />
      </div>

      <div id="zoom-inputs-host" style={{ fontSize: '200%' }}>
        <MonolithProvider theme="dark" density="dense">
          <div style={{ display: 'grid', gap: 10 }}>
            <Input id="dense-sm-input" size="sm" defaultValue="Zoomed text" />
            <div dir="rtl" id="rtl-nf-wrap">
              <NumberField id="dense-sm-nf" size="sm" defaultValue={42} />
            </div>
          </div>
        </MonolithProvider>
      </div>

      <div id="forced-colors-host" style={{ display: 'grid', gap: 12 }}>
        <RadioGroup defaultValue="r1">
          <RadioItem id="fc-radio-1" value="r1" label="First choice" />
          <RadioItem id="fc-radio-2" value="r2" label="Second choice" />
        </RadioGroup>
        <Switch id="fc-switch" defaultChecked label="Enabled switch" />
        <Tabs defaultValue="t1" variant="pill">
          <TabsList>
            <TabsTrigger id="fc-tab-1" value="t1">Overview</TabsTrigger>
            <TabsTrigger id="fc-tab-2" value="t2">Details</TabsTrigger>
            <TabsIndicator />
          </TabsList>
          <TabsContent value="t1">Tab 1</TabsContent>
          <TabsContent value="t2">Tab 2</TabsContent>
        </Tabs>
      </div>

      <div id="select-a11y-host" style={{ display: 'grid', gap: 10 }}>
        <Field>
          <FieldLabel>Region</FieldLabel>
          <Select defaultValue="eu">
            <SelectTrigger id="sel-in-field-trig">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="eu">Europe</SelectItem>
              <SelectItem value="us">North America</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Select defaultValue="dark" items={{ dark: 'Dark Mode', light: 'Light Mode' }}>
          <SelectTrigger id="sel-standalone-trig">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="dark">Dark Mode</SelectItem>
            <SelectItem value="light">Light Mode</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function NavigationMotionStage() {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  return (
    <div style={{ minHeight: '100vh' }}>
      <FloatingNav
        id="fnav-rt"
        brand={<span>Monolith</span>}
        links={
          <>
            <FloatingNavLink id="fnav-link-docs" href="#docs">Docs</FloatingNavLink>
            <FloatingNavLink id="fnav-link-tokens" href="#tokens">Tokens</FloatingNavLink>
            <FloatingNavLink id="fnav-link-grid" href="#grid">Components</FloatingNavLink>
            <FloatingNavLink id="fnav-link-motion" href="#motion">Motion</FloatingNavLink>
          </>
        }
        actions={<Button id="fnav-cta" size="sm">Launch</Button>}
      />

      <div style={{ display: 'flex', gap: 24, padding: 24, alignItems: 'flex-start' }}>
        <Sidebar
          id="rt-sidebar"
          collapsed={sidebarCollapsed}
          onCollapsedChange={setSidebarCollapsed}
          drawerBelow={null}
          header={
            <SidebarHeader heading="Workspace">
              <SidebarToggle id="rt-sidebar-toggle" />
            </SidebarHeader>
          }
        >
          <SidebarItem href="#overview">Overview</SidebarItem>
          <SidebarItem href="#settings">Settings</SidebarItem>
        </Sidebar>

        <NavigationMenu id="rt-navmenu">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger id="nm-trig-wide">Wide Panel</NavigationMenuTrigger>
              <NavigationMenuContent id="nm-panel-wide">
                <div style={{ width: 420 }}>
                  <NavigationMenuLink
                    href="#wide-1"
                    title="Architecture Overview"
                    description="Consistent panel width guarantees zero text re-wrapping while the viewport container animates smoothly."
                  />
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuTrigger id="nm-trig-narrow">Narrow Panel</NavigationMenuTrigger>
              <NavigationMenuContent id="nm-panel-narrow">
                <div style={{ width: 210 }}>
                  <NavigationMenuLink
                    href="#narrow-1"
                    title="Quick Links"
                    description="Compact menu summary."
                  />
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
    </div>
  );
}

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const group = params.get('group') ?? 'stack';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';

  return (
    <MonolithProvider theme="dark" density="editorial">
      {group === 'stack' && <StackStage />}
      {group === 'short' && <ShortViewportStage />}
      {group === 'overrides' && <OverridesDirStage rootDir={dir} />}
      {group === 'mobile' && <MobileTouchStage />}
      {group === 'forms' && <FormsA11yStage />}
      {group === 'nav' && <NavigationMotionStage />}
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

describe('Overlay dismissal, short viewports, and form states', { concurrency: 3 }, () => {
  let browser: Browser;
  let harness: MountedHarness;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('nested Escape isolation, opener removal fallback, and outside dismiss stack isolation', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=stack`, { waitUntil: 'load' });

      // Combobox inside Dialog
      await page.click('#stack-dialog-trig');
      await page.waitForSelector('#stack-dialog-content', { state: 'visible' });
      await page.click('#stack-combo-host input[role="combobox"]');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'visible' });
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'detached' });
      assert.equal(await page.locator('#stack-dialog-content').isVisible(), true);

      // MultiSelect inside Dialog
      await page.click('#stack-multi-host button[aria-haspopup="listbox"]');
      await page.waitForSelector('[data-slot="multi-select-content"]', { state: 'visible' });
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="multi-select-content"]', { state: 'detached' });
      assert.equal(await page.locator('#stack-dialog-content').isVisible(), true);

      await page.keyboard.press('Escape');
      await page.waitForSelector('#stack-dialog-content', { state: 'detached' });

      // Opener removed while Dialog is open restores focus to surviving sibling
      await page.click('#removable-dialog-trig');
      await page.waitForSelector('#removable-dialog-content', { state: 'visible' });
      await page.click('#remove-opener-inside-btn');
      await page.waitForSelector('#removable-dialog-trig', { state: 'detached' });
      await page.click('#close-rem-dialog-btn');
      await page.waitForSelector('#removable-dialog-content', { state: 'detached' });
      const activeAfterRemove = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
      assert.notEqual(activeAfterRemove, 'BODY', 'Focus must not drop to BODY when opener is removed');
      assert.equal(activeAfterRemove, 'surviving-sibling-btn');

      // Clicking outside nested Select dismisses Select only, leaving Dialog open
      await page.click('#nested-sel-dialog-trig');
      await page.waitForSelector('#nested-sel-dialog-content', { state: 'visible' });
      await page.click('#nested-select-trig');
      await page.waitForSelector('#nested-select-content', { state: 'visible' });
      const dlgBox = await page.locator('#nested-sel-dialog-content').boundingBox();
      assert.ok(dlgBox);
      await page.mouse.click(dlgBox.x + dlgBox.width - 20, dlgBox.y + dlgBox.height - 16);
      await page.waitForSelector('#nested-select-content', { state: 'hidden' });
      assert.equal(await page.locator('#nested-select-content').isVisible(), false);
      await page.waitForTimeout(80);
      assert.equal(await page.locator('#nested-sel-dialog-content').isVisible(), true);

      await page.click('#nested-select-trig');
      await page.waitForSelector('#nested-select-content', { state: 'visible' });
      await page.mouse.click(20, 20);
      await page.waitForSelector('#nested-select-content', { state: 'hidden' });
      assert.equal(await page.locator('#nested-select-content').isVisible(), false);
      await page.waitForTimeout(80);
      assert.equal(await page.locator('#nested-sel-dialog-content').isVisible(), true);
    } finally {
      await ctx.close();
    }
  });

  it('MultiSelect and Combobox fit within short 360x380 viewports without clipping', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 380 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=short`, { waitUntil: 'load' });

      await page.click('#short-combo-host input[role="combobox"]');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'visible' });
      await page.waitForTimeout(220);
      const comboRect = await page.locator('[data-slot="combobox-content"]').boundingBox();
      assert.ok(comboRect && comboRect.y >= 0 && comboRect.y + comboRect.height <= 380.5, `Combobox clipped viewport: ${JSON.stringify(comboRect)}`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'detached' });

      await page.click('#short-multi-host button[aria-haspopup="listbox"]');
      await page.waitForSelector('[data-slot="multi-select-content"]', { state: 'visible' });
      await page.waitForTimeout(220);
      const multiRect = await page.locator('[data-slot="multi-select-content"]').boundingBox();
      assert.ok(multiRect && multiRect.y >= 0 && multiRect.y + multiRect.height <= 380.5, `MultiSelect clipped viewport: ${JSON.stringify(multiRect)}`);
    } finally {
      await ctx.close();
    }
  });

  it('className p-0 / style padding overrides, explicit dir portals, and Drawer 4px drag inertness', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=overrides&dir=ltr`, { waitUntil: 'load' });

      // Popover p-0 and style={{ padding: 24 }}
      await page.click('#pop-p0-trig');
      await page.waitForSelector('#pop-p0-content', { state: 'visible' });
      const popP0 = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('pop-p0-content')!);
        return { top: parseFloat(cs.paddingTop), left: parseFloat(cs.paddingLeft) };
      });
      assert.deepEqual(popP0, { top: 0, left: 0 });
      await page.keyboard.press('Escape');

      await page.click('#pop-p24-trig');
      await page.waitForSelector('#pop-p24-content', { state: 'visible' });
      const popP24 = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('pop-p24-content')!);
        return { top: parseFloat(cs.paddingTop), left: parseFloat(cs.paddingLeft) };
      });
      assert.deepEqual(popP24, { top: 24, left: 24 });
      await page.keyboard.press('Escape');

      // Select p-0
      await page.click('#sel-p0-trig');
      await page.waitForSelector('#sel-p0-content', { state: 'visible' });
      const selP0 = await page.evaluate(() => {
        const popup = document.getElementById('sel-p0-content')!;
        const cs = getComputedStyle(popup);
        const vp = popup.querySelector('[data-slot="scroll-area-viewport"]') ?? popup;
        const vcs = getComputedStyle(vp);
        return { top: parseFloat(cs.paddingTop), vpTop: parseFloat(vcs.paddingTop) };
      });
      assert.equal(selP0.top, 0);
      assert.equal(selP0.vpTop, 0);
      await page.keyboard.press('Escape');

      // Select explicit dir="rtl" inside LTR root
      await page.click('#sel-dir-trig');
      await page.waitForSelector('#sel-dir-content', { state: 'visible' });
      const selDir = await page.evaluate(() => getComputedStyle(document.getElementById('sel-dir-content')!).direction);
      assert.equal(selDir, 'rtl');
      await page.keyboard.press('Escape');

      // Dialog p-0 & dir="rtl"
      await page.click('#dlg-p0-trig');
      await page.waitForSelector('#dlg-p0-content', { state: 'visible' });
      const dlgInfo = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('dlg-p0-content')!);
        return { top: parseFloat(cs.paddingTop), dir: cs.direction };
      });
      assert.deepEqual(dlgInfo, { top: 0, dir: 'rtl' });
      await page.keyboard.press('Escape');

      // AlertDialog p-0 & dir="rtl"
      await page.click('#adlg-p0-trig');
      await page.waitForSelector('#adlg-p0-content', { state: 'visible' });
      const adlgInfo = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('adlg-p0-content')!);
        return { top: parseFloat(cs.paddingTop), dir: cs.direction };
      });
      assert.deepEqual(adlgInfo, { top: 0, dir: 'rtl' });
      await page.keyboard.press('Escape');

      // SplitButton popupClassName="p-0"
      await page.click('#split-p0-host button[aria-haspopup="menu"]');
      await page.waitForSelector('[data-slot="split-button-content"]', { state: 'visible' });
      const splitP0 = await page.evaluate(() => {
        const cs = getComputedStyle(document.querySelector('[data-slot="split-button-content"]')!);
        return { top: parseFloat(cs.paddingTop), left: parseFloat(cs.paddingLeft) };
      });
      assert.deepEqual(splitP0, { top: 0, left: 0 });
      await page.keyboard.press('Escape');

      // Drawer p-0 and exact 4px drag stays inert
      await page.click('#drw-p0-trig');
      await page.waitForSelector('#drw-p0-content', { state: 'visible' });
      await page.waitForTimeout(300);
      const drwInfo = await page.evaluate(() => {
        const cs = getComputedStyle(document.getElementById('drw-p0-content')!);
        return { top: parseFloat(cs.paddingTop), left: parseFloat(cs.paddingLeft) };
      });
      assert.deepEqual(drwInfo, { top: 0, left: 0 });

      const drwBox = await page.locator('#drw-p0-content').boundingBox();
      assert.ok(drwBox);
      const startX = drwBox.x + 24;
      const startY = drwBox.y + 24;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 4, startY);
      const drag4px = await page.evaluate(() => {
        const el = document.getElementById('drw-p0-content')!;
        return {
          dragging: el.hasAttribute('data-dragging'),
          transform: getComputedStyle(el).transform,
        };
      });
      assert.equal(drag4px.dragging, false, 'Exact 4px pointer drag must stay inert');
      await page.mouse.up();
      assert.equal(await page.locator('#drw-p0-content').isVisible(), true);
    } finally {
      await ctx.close();
    }
  });

  it('360px coarse Pagination zero overflow & Calendar dynamic resize/hidden reveal nudge', async () => {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=mobile`, { waitUntil: 'load' });
      await page.waitForTimeout(100);

      // Editorial and Dense Pagination fit within 360px coarse viewport across page turns
      for (const hostId of ['pg-ed-host', 'pg-dense-host']) {
        const checkLayout = async () =>
          page.evaluate((id) => {
            const host = document.getElementById(id)!;
            const nav = host.querySelector('nav')!;
            const nextBtn = host.querySelector('button[aria-label="Next page"]')!;
            const prevBtn = host.querySelector('button[aria-label="Previous page"]')!;
            return {
              docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
              navOverflow: nav.scrollWidth > nav.clientWidth + 0.5,
              prevX: prevBtn.getBoundingClientRect().left,
              nextX: nextBtn.getBoundingClientRect().left,
            };
          }, hostId);

        const initial = await checkLayout();
        assert.equal(initial.docOverflow, false, `${hostId} caused document horizontal overflow`);
        assert.equal(initial.navOverflow, false, `${hostId} pagination nav overflowed`);

        await page.locator(`#${hostId} button[aria-label="Page 12"]`).tap();
        const at12 = await checkLayout();
        assert.equal(at12.navOverflow, false);
        assert.ok(Math.abs(at12.prevX - initial.prevX) <= 1, `${hostId} Previous shifted`);
        assert.ok(Math.abs(at12.nextX - initial.nextX) <= 1, `${hostId} Next shifted`);
      }

      // Calendar mounted at 360px -> resized to 309px & hidden mount revealed at 309px
      await page.locator('#resize-cal-309').tap();
      await page.waitForTimeout(80);
      const resizedNudge = await page.evaluate(() => {
        const sp = document.querySelector('#cal-resize-host [data-slot="calendar-scrollport"]') as HTMLElement | null;
        return sp ? sp.scrollLeft : -1;
      });
      assert.ok(resizedNudge > 0, `Resized 360->309px Calendar must nudge scrollLeft > 0, got ${resizedNudge}`);

      await page.locator('#reveal-cal-309').tap();
      await page.waitForTimeout(80);
      const revealedNudge = await page.evaluate(() => {
        const sp = document.querySelector('#cal-hidden-host [data-slot="calendar-scrollport"]') as HTMLElement | null;
        return sp ? sp.scrollLeft : -1;
      });
      assert.ok(revealedNudge > 0, `Hidden->revealed 309px Calendar must nudge scrollLeft > 0, got ${revealedNudge}`);
    } finally {
      await ctx.close();
    }
  });

  it('Form state, Field aria wiring, 200% zoom, forced-colors, RTL NumberField, Select name', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=forms`, { waitUntil: 'load' });

      // ColorPicker unchanged value blur emits 0 onChange calls
      const hexInput = page.locator('input[aria-label="Hex color value"]');
      await hexInput.focus();
      await hexInput.press('Enter');
      await hexInput.evaluate((el) => (el as HTMLElement).blur());
      assert.equal(await page.locator('#color-change-count').textContent(), '0');

      // ColorPicker & InputOTP inside invalid Field merge aria-describedby & aria-invalid
      const colorAria = await page.evaluate(() => {
        const inp = document.querySelector('input[aria-label="Hex color value"]')!;
        return {
          invalid: inp.getAttribute('aria-invalid'),
          describedBy: inp.getAttribute('aria-describedby') ?? '',
        };
      });
      assert.equal(colorAria.invalid, 'true');
      assert.ok(colorAria.describedBy.split(/\s+/).filter(Boolean).length >= 2);

      const otpAria = await page.evaluate(() => {
        const inp = document.querySelector('[data-slot="input-otp"] input')!;
        return {
          invalid: inp.getAttribute('aria-invalid'),
          describedBy: inp.getAttribute('aria-describedby') ?? '',
        };
      });
      assert.equal(otpAria.invalid, 'true');
      assert.ok(otpAria.describedBy.split(/\s+/).filter(Boolean).length >= 2);

      // MultiSelect chip removal keeps focus on remaining chip / trigger
      await page.locator('#forms-multi-host [data-slot="multi-select-chip"] button').first().click();
      await page.waitForTimeout(40);
      const focusAfterChipRemove = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        inMulti: Boolean(document.activeElement?.closest('#forms-multi-host')),
      }));
      assert.equal(focusAfterChipRemove.inMulti, true, `Focus dropped to ${focusAfterChipRemove.tag}`);

      // Combobox click reopens when already focused & Spinner hidden from AT during loading
      const comboInp = page.locator('#forms-combo-host input[role="combobox"]');
      await comboInp.click();
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'visible' });
      const loadingCheck = await page.evaluate(() => {
        const status = document.querySelector('[data-slot="combobox-content"] [role="status"]')!;
        const spinner = status.querySelector('[data-slot="spinner"]');
        const hiddenWrap = spinner?.closest('[aria-hidden="true"]');
        return { text: status.textContent?.trim(), spinnerHidden: Boolean(hiddenWrap) };
      });
      assert.equal(loadingCheck.spinnerHidden, true);
      assert.equal(loadingCheck.text, 'Fetching results...');
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'detached' });
      // Focused input click reopens menu
      await comboInp.click();
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'visible' });
      await page.keyboard.press('Escape');

      // 200% zoomed Dense sm Input & NumberField expand > 24px and NumberField keeps dir="ltr"
      const zoomCheck = await page.evaluate(async () => {
        const prevRootFs = document.documentElement.style.fontSize;
        document.documentElement.style.fontSize = '200%';
        try {
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          );
          const inp = document.getElementById('dense-sm-input')!;
          const nfInp = document.querySelector('#rtl-nf-wrap input') as HTMLInputElement;
          return {
            inpHeight: inp.getBoundingClientRect().height,
            nfHeight: nfInp.getBoundingClientRect().height,
            nfDirAttr: nfInp.getAttribute('dir'),
            nfDirComputed: getComputedStyle(nfInp).direction,
          };
        } finally {
          document.documentElement.style.fontSize = prevRootFs;
        }
      });
      assert.ok(zoomCheck.inpHeight > 28, `Zoomed Input failed to grow vertically: ${zoomCheck.inpHeight}`);
      assert.ok(zoomCheck.nfHeight > 28, `Zoomed NumberField failed to grow vertically: ${zoomCheck.nfHeight}`);
      assert.equal(zoomCheck.nfDirAttr, 'ltr');
      assert.equal(zoomCheck.nfDirComputed, 'ltr');

      // SelectTrigger accessible name without caller aria-label
      const fieldSelAx = await page.locator('#sel-in-field-trig').ariaSnapshot();
      const standaloneSelAx = await page.locator('#sel-standalone-trig').ariaSnapshot();
      assert.ok(fieldSelAx.includes('Region'), `Field Select missing name: ${fieldSelAx}`);
      assert.ok(standaloneSelAx.includes('Dark Mode'), `Standalone Select missing name: ${standaloneSelAx}`);

      // forced-colors active differentiation on RadioGroup, Switch, Tabs
      await page.emulateMedia({ forcedColors: 'active' });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      await page.waitForFunction(
        () => {
          const host = document.getElementById('forced-colors-host');
          if (!host) return false;
          const els = [host, ...host.querySelectorAll('*')];
          return els.every((el) => el.getAnimations().every((a) => a.playState !== 'running'));
        },
        undefined,
        { timeout: 2000 },
      );
      const fcStyles = await page.evaluate(() => {
        const radios = document.querySelectorAll('#forced-colors-host [role="radio"]');
        const radioChecked = radios[0]!;
        const radioUnchecked = radios[1]!;
        const radioIndicator = radioChecked.firstElementChild as HTMLElement;
        const sw = document.querySelector('#forced-colors-host [role="switch"]')!;
        const tabActive = document.querySelector('#fc-tab-1')!;
        const tabInactive = document.querySelector('#fc-tab-2')!;
        const r1Border = getComputedStyle(radioChecked).borderColor;
        const r2Border = getComputedStyle(radioUnchecked).borderColor;
        const swBg = getComputedStyle(sw).backgroundColor;
        const swBorder = getComputedStyle(sw).borderColor;
        return {
          radioDiff: r1Border !== r2Border,
          radioIndicatorBg: getComputedStyle(radioIndicator).backgroundColor,
          r1Border,
          swBorder,
          swBg,
          tabDiff:
            getComputedStyle(tabActive).backgroundColor !== getComputedStyle(tabInactive).backgroundColor ||
            getComputedStyle(tabActive).borderColor !== getComputedStyle(tabInactive).borderColor,
        };
      });
      assert.equal(fcStyles.radioDiff, true, 'Checked RadioItem must differ under forced-colors');
      assert.equal(fcStyles.radioIndicatorBg, fcStyles.r1Border, 'Checked RadioIndicator must match Highlight');
      assert.notEqual(fcStyles.swBg, 'rgba(0, 0, 0, 0)');
      assert.equal(fcStyles.swBg, fcStyles.swBorder, 'Checked Switch must use Highlight fill and border');
      assert.equal(fcStyles.tabDiff, true, 'Active TabsTrigger must differ under forced-colors');
    } finally {
      await ctx.close();
    }
  });

  it('FloatingNav resize focus, SidebarToggle trajectory, and NavigationMenu fixed content width', async () => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 760 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=nav`, { waitUntil: 'load' });
      await page.waitForSelector('#fnav-rt');

      // Open compact menu, wait until close button inside overlay is focused -> widen to 1280px
      await page.click('#fnav-rt button[aria-expanded]');
      await page.waitForSelector('[data-slot="floating-nav-menu"]', { state: 'visible' });
      await page.waitForFunction(() =>
        Boolean(document.activeElement?.closest('[data-slot="floating-nav-menu"]')),
      );
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForSelector('[data-slot="floating-nav-menu"]', { state: 'detached' });
      await page.waitForTimeout(80);
      const afterWiden = await page.evaluate(() => ({
        tag: document.activeElement?.tagName,
        inNav: Boolean(document.activeElement?.closest('#fnav-rt')),
      }));
      assert.equal(afterWiden.inNav, true, `Focus dropped to ${afterWiden.tag} after widening`);

      // Sample SidebarToggle & Sidebar right edge across 0..320ms collapse
      await page.evaluate(() => {
        const samples: Array<{ t: number; asideRight: number; toggleRight: number; toggleLeft: number; asideLeft: number; width: number }> = [];
        (window as unknown as { __sbSamples: typeof samples; __sbDone: boolean }).__sbSamples = samples;
        (window as unknown as { __sbDone: boolean }).__sbDone = false;
        const t0 = performance.now();
        const tick = () => {
          const aside = document.getElementById('rt-sidebar')!;
          const toggle = document.getElementById('rt-sidebar-toggle')!;
          const ar = aside.getBoundingClientRect();
          const tr = toggle.getBoundingClientRect();
          samples.push({
            t: performance.now() - t0,
            asideRight: ar.right,
            toggleRight: tr.right,
            toggleLeft: tr.left,
            asideLeft: ar.left,
            width: ar.width,
          });
          if (!(window as unknown as { __sbDone: boolean }).__sbDone) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      await page.click('#rt-sidebar-toggle');
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      await page.waitForFunction(
        () => {
          const aside = document.getElementById('rt-sidebar');
          return Boolean(
            aside && aside.getAnimations().every((a) => a.playState !== 'running'),
          );
        },
        undefined,
        { timeout: 2000 },
      );
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
      const sbSamples = await page.evaluate(() => {
        (window as unknown as { __sbDone: boolean }).__sbDone = true;
        return (window as unknown as {
          __sbSamples: Array<{ t: number; asideRight: number; toggleRight: number; toggleLeft: number; asideLeft: number; width: number }>;
        }).__sbSamples;
      });
      assert.ok(sbSamples.length >= 4);
      const lastSb = sbSamples[sbSamples.length - 1]!;
      assert.ok(Math.abs(lastSb.width - 64) <= 1, `Sidebar collapsed width=${lastSb.width}`);
      for (const s of sbSamples) {
        const trailingGap = s.asideRight - s.toggleRight;
        assert.ok(
          trailingGap >= 15 && trailingGap <= 21,
          `SidebarToggle teleported off trailing edge at t=${s.t.toFixed(1)}ms: gap=${trailingGap.toFixed(2)}px (asideW=${s.width.toFixed(1)})`,
        );
      }
      const leftMargin = lastSb.toggleLeft - lastSb.asideLeft;
      const rightMargin = lastSb.asideRight - lastSb.toggleRight;
      assert.ok(Math.abs(leftMargin - rightMargin) <= 1.5, `Collapsed toggle not centered: L=${leftMargin}, R=${rightMargin}`);

      // NavigationMenu wide <-> narrow hover never squeezes panel widths mid-animation
      await page.hover('#nm-trig-wide');
      await page.waitForSelector('#nm-panel-wide', { state: 'visible' });
      await page.waitForTimeout(280);

      await page.evaluate(() => {
        const widths: number[] = [];
        (window as unknown as { __nmWidths: number[]; __nmDone: boolean }).__nmWidths = widths;
        (window as unknown as { __nmDone: boolean }).__nmDone = false;
        const tick = () => {
          const narrow = document.getElementById('nm-panel-narrow');
          if (narrow) {
            widths.push(narrow.getBoundingClientRect().width);
          }
          if (!(window as unknown as { __nmDone: boolean }).__nmDone) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      await page.hover('#nm-trig-narrow');
      await page.waitForSelector('#nm-panel-narrow', { state: 'visible' });
      await page.waitForTimeout(300);
      const nmWidths = await page.evaluate(() => {
        (window as unknown as { __nmDone: boolean }).__nmDone = true;
        return (window as unknown as { __nmWidths: number[] }).__nmWidths;
      });
      assert.ok(nmWidths.length >= 2);
      const minW = Math.min(...nmWidths);
      const maxW = Math.max(...nmWidths);
      assert.ok(maxW - minW <= 1.5, `NavigationMenuContent narrow width drifted mid-transition: min=${minW}, max=${maxW}`);

      // Reverse direction: narrow -> wide hover never squeezes panel widths mid-animation
      await page.evaluate(() => {
        const widths: number[] = [];
        (window as unknown as { __nmWideWidths: number[]; __nmWideDone: boolean }).__nmWideWidths = widths;
        (window as unknown as { __nmWideDone: boolean }).__nmWideDone = false;
        const tick = () => {
          const wide = document.getElementById('nm-panel-wide');
          if (wide) {
            widths.push(wide.getBoundingClientRect().width);
          }
          if (!(window as unknown as { __nmWideDone: boolean }).__nmWideDone) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      await page.hover('#nm-trig-wide');
      await page.waitForSelector('#nm-panel-wide', { state: 'visible' });
      await page.waitForTimeout(300);
      const nmWideWidths = await page.evaluate(() => {
        (window as unknown as { __nmWideDone: boolean }).__nmWideDone = true;
        return (window as unknown as { __nmWideWidths: number[] }).__nmWideWidths;
      });
      assert.ok(nmWideWidths.length >= 2);
      const minWideW = Math.min(...nmWideWidths);
      const maxWideW = Math.max(...nmWideWidths);
      assert.ok(maxWideW - minWideW <= 1.5, `NavigationMenuContent wide width drifted mid-transition: min=${minWideW}, max=${maxWideW}`);
    } finally {
      await ctx.close();
    }
  });
});
