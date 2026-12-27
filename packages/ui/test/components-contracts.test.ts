import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as UI from '../src/index.ts';

const testDir = dirname(fileURLToPath(import.meta.url));

it('Cluster limits untyped callers to peer spacing', () => {
  for (const props of [{ level: 4 }, { step: 'section' }]) {
    const html = render(React.createElement(UI.Cluster, props as UI.ClusterProps));
    assert.match(html, /gap:var\(--space-level-2\)/);
  }
});

const EXPECTED_EXPORTS = [
  // Core providers & utilities
  'cn',
  'MeniscusGlassFilter',
  'MonolithProvider',
  'ConcentricProvider',
  'ConcentricReset',
  'MeasuredShape',
  // Wave 1 (13 modules: Toggle / ToggleGroup & LayoutPrimitives share modules)
  'Region',
  'Section',
  'Stack',
  'Cluster',
  'Prose',
  'Surface',
  'Card',
  'CardHeader',
  'CardBody',
  'CardFooter',
  'BentoGrid',
  'BentoItem',
  'SplitLayout',
  'SplitMain',
  'SplitSide',
  'GlassSurface',
  'Heading',
  'Text',
  'Badge',
  'StatusDot',
  'Divider',
  'Button',
  'IconButton',
  'Toggle',
  'ToggleGroup',
  'Link',
  'VisuallyHidden',
  'TileStrip',
  'TileStripItem',
  'ScrollStage',
  'ScrollTrack',
  'ScrollTrackItem',
  // Wave 2 (11)
  'Field',
  'FieldLabel',
  'FieldDescription',
  'FieldError',
  'Input',
  'InputGroup',
  'Textarea',
  'NumberField',
  'Select',
  'SelectTrigger',
  'SelectValue',
  'SelectContent',
  'SelectItem',
  'Combobox',
  'Checkbox',
  'RadioGroup',
  'RadioItem',
  'Switch',
  'Slider',
  'PasswordInput',
  'MultiSelect',
  // Wave 3 (8)
  'InputOTP',
  'TagInput',
  'ColorPicker',
  'Calendar',
  'DatePicker',
  'DateRangePicker',
  'FileDropzone',
  'TimePicker',
  // Wave 4 (9)
  'FloatingNav',
  'FloatingNavLink',
  'FloatingNavGroup',
  'Toolbar',
  'ToolbarButton',
  'SplitButton',
  'Menubar',
  'MenubarMenu',
  'MenubarTrigger',
  'NavigationMenu',
  'NavigationMenuList',
  'NavigationMenuItem',
  'NavigationMenuTrigger',
  'Sidebar',
  'Tabs',
  'TabsList',
  'TabsTrigger',
  'TabsIndicator',
  'TabsContent',
  'Breadcrumb',
  'Pagination',
  'AppShell',
  // Wave 5 (9)
  'Dialog',
  'DialogTrigger',
  'DialogContent',
  'AlertDialog',
  'AlertDialogTrigger',
  'AlertDialogContent',
  'Drawer',
  'DrawerTrigger',
  'DrawerContent',
  'CommandPalette',
  'Popover',
  'PopoverTrigger',
  'PopoverContent',
  'HoverCard',
  'HoverCardTrigger',
  'HoverCardContent',
  'DropdownMenu',
  'DropdownMenuTrigger',
  'DropdownMenuContent',
  'ContextMenu',
  'ContextMenuTrigger',
  'ContextMenuContent',
  'Tooltip',
  'TooltipProvider',
  'TooltipTrigger',
  'TooltipContent',
  // Wave 6 (22)
  'DataTable',
  'TreeView',
  'PropertyInspector',
  'Stat',
  'Avatar',
  'AvatarGroup',
  'Timeline',
  'CodeBlock',
  'Kbd',
  'Alert',
  'Banner',
  'ToastProvider',
  'ToastViewport',
  'Progress',
  'Spinner',
  'Skeleton',
  'EmptyState',
  'Accordion',
  'AccordionItem',
  'AccordionTrigger',
  'AccordionPanel',
  'Collapsible',
  'CollapsibleTrigger',
  'CollapsiblePanel',
  'Stepper',
  'Carousel',
  'ScrollArea',
  'ResizableGroup',
  'ResizablePanel',
  'ResizableHandle',
  'MediaFrame',
  'Scrim',
  'Marquee',
  // Wave 7 — Data Visualization (4)
  'BarChart',
  'LineChart',
  'AreaChart',
  'Sparkline',
] as const;

function el<P extends object>(
  Comp: React.ComponentType<P>,
  props: (Omit<P, 'children'> & React.Attributes) | null,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement(Comp as React.ComponentType<Record<string, unknown>>, props as Record<string, unknown> | null, ...children);
}

function render(node: React.ReactElement): string {
  return renderToStaticMarkup(el(UI.MonolithProvider, null, node));
}

describe('Package public exports & rendered data-slot contract', () => {
  it('exports every documented primitive across Waves 1-7', () => {
    const exported = UI as Record<string, unknown>;
    for (const symbol of EXPECTED_EXPORTS) {
      assert.ok(symbol in exported && exported[symbol] !== undefined, `Missing export: ${symbol}`);
    }
  });

  it('stamps expected data-slot attributes across Waves 1-7 rendered elements', () => {
    const html = render(
      React.createElement(
        React.Fragment,
        null,
        // Wave 1
        React.createElement(
          UI.Region,
          null,
          React.createElement(
            UI.Section,
            null,
            React.createElement(UI.Stack, null, React.createElement(UI.Cluster, null, React.createElement(UI.Prose, null, 'P'))),
          ),
        ),
        React.createElement(UI.Surface, null, 's'),
        React.createElement(
          UI.Card,
          null,
          React.createElement(UI.CardHeader, null, 'h'),
          React.createElement(UI.CardBody, null, 'b'),
          React.createElement(UI.CardFooter, null, 'f'),
        ),
        React.createElement(UI.BentoGrid, null, React.createElement(UI.BentoItem, null, 'bi')),
        React.createElement(
          UI.SplitLayout,
          null,
          React.createElement(UI.SplitMain, null, 'm'),
          React.createElement(UI.SplitSide, null, 's'),
        ),
        React.createElement(UI.GlassSurface, null, 'g'),
        React.createElement(UI.Heading, null, 'H'),
        React.createElement(UI.Text, null, 'T'),
        React.createElement(UI.Badge, null, React.createElement(UI.StatusDot, null), 'B'),
        React.createElement(UI.Divider, null),
        React.createElement(UI.Button, null, 'Btn'),
        el(UI.IconButton, { 'aria-label': 'Act' }, 'X'),
        React.createElement(
          UI.ToggleGroup,
          { defaultValue: ['a'] },
          React.createElement(UI.Toggle, { value: 'a' }, 'A'),
        ),
        // Wave 2
        React.createElement(
          UI.Field,
          null,
          React.createElement(UI.FieldLabel, null, 'L'),
          React.createElement(UI.Input, null),
          React.createElement(UI.FieldDescription, null, 'D'),
        ),
        React.createElement(UI.InputGroup, null, React.createElement(UI.Input, null)),
        React.createElement(UI.Textarea, null),
        React.createElement(UI.NumberField, { defaultValue: 1 }),
        React.createElement(
          UI.Select,
          null,
          React.createElement(UI.SelectTrigger, null, React.createElement(UI.SelectValue, null)),
        ),
        React.createElement(UI.Combobox, { options: [{ value: '1', label: 'One' }], ariaLabel: 'cb' }),
        React.createElement(UI.Checkbox, { label: 'chk' }),
        React.createElement(
          UI.RadioGroup,
          { defaultValue: 'r1' },
          React.createElement(UI.RadioItem, { value: 'r1', label: 'R1' }),
        ),
        React.createElement(UI.Switch, { label: 'sw' }),
        React.createElement(UI.Slider, { defaultValue: 50, 'aria-label': 'sl' }),
        // Wave 3
        React.createElement(UI.InputOTP, null),
        React.createElement(UI.TagInput, null),
        React.createElement(UI.ColorPicker, null),
        React.createElement(UI.Calendar, null),
        React.createElement(UI.DatePicker, null),
        React.createElement(UI.DateRangePicker, null),
        React.createElement(UI.FileDropzone, null),
        // Wave 4
        React.createElement(UI.FloatingNav, { layout: 'split', brand: 'M' }),
        React.createElement(
          UI.FloatingNav,
          { layout: 'unified', brand: 'U', links: React.createElement(UI.FloatingNavLink, { href: '#a' }, 'A') },
        ),
        React.createElement(UI.Toolbar, null, React.createElement(UI.ToolbarButton, null, 'tb')),
        React.createElement(UI.SplitButton, { items: [{ id: '1', label: 'One' }] }, 'Split'),
        React.createElement(
          UI.Menubar,
          null,
          React.createElement(UI.MenubarMenu, null, React.createElement(UI.MenubarTrigger, null, 'File')),
        ),
        React.createElement(
          UI.NavigationMenu,
          { includeViewport: false },
          React.createElement(
            UI.NavigationMenuList,
            null,
            React.createElement(
              UI.NavigationMenuItem,
              null,
              React.createElement(UI.NavigationMenuTrigger, null, 'Menu'),
            ),
          ),
        ),
        React.createElement(UI.Sidebar, null, 'side'),
        React.createElement(
          UI.Tabs,
          { defaultValue: 't1', variant: 'pill' },
          React.createElement(UI.TabsList, null, React.createElement(UI.TabsTrigger, { value: 't1' }, 'T1')),
          React.createElement(UI.TabsContent, { value: 't1' }, 'C1'),
        ),
        React.createElement(
          UI.Breadcrumb,
          null,
          React.createElement(UI.BreadcrumbList, null, React.createElement(UI.BreadcrumbItem, null, React.createElement(UI.BreadcrumbPage, null, 'Home'))),
        ),
        React.createElement(UI.Pagination, { totalPages: 3, page: 1, onPageChange: () => {} }),
        // Wave 5 triggers
        React.createElement(UI.Dialog, null, React.createElement(UI.DialogTrigger, null, 'D')),
        React.createElement(UI.AlertDialog, null, React.createElement(UI.AlertDialogTrigger, null, 'AD')),
        React.createElement(UI.Drawer, null, React.createElement(UI.DrawerTrigger, null, 'Dr')),
        React.createElement(UI.Popover, null, React.createElement(UI.PopoverTrigger, null, 'P')),
        React.createElement(UI.HoverCard, null, React.createElement(UI.HoverCardTrigger, null, 'HC')),
        React.createElement(UI.DropdownMenu, null, React.createElement(UI.DropdownMenuTrigger, null, 'DM')),
        React.createElement(UI.ContextMenu, null, React.createElement(UI.ContextMenuTrigger, null, 'CM')),
        React.createElement(UI.TooltipProvider, null, React.createElement(UI.Tooltip, null, React.createElement(UI.TooltipTrigger, null, 'TT'))),
        // Wave 6
        React.createElement(UI.DataTable<{ id: string; n: string }>, {
          columns: [{ id: 'n', header: 'Name', accessor: (r) => r.n, sortable: true }],
          data: [{ id: '1', n: 'Row' }],
          getRowId: (r) => r.id,
          stickyHeader: true,
        }),
        React.createElement(UI.TreeView, { items: [{ id: 'r', label: 'Root' }] }),
        React.createElement(UI.PropertyInspector, { sections: [{ id: 's', title: 'S', items: [{ id: 'i', label: 'K', value: 'V' }] }] }),
        React.createElement(UI.Stat, { label: 'Users', value: '42' }),
        React.createElement(UI.AvatarGroup, null, React.createElement(UI.Avatar, { name: 'Ada' })),
        React.createElement(UI.Timeline, { items: [{ id: '1', title: 'Init' }] }),
        React.createElement(UI.CodeBlock, { code: 'const x = 1;' }),
        React.createElement(UI.Kbd, null, 'K'),
        React.createElement(UI.Alert, { title: 'Note' }, 'Body'),
        React.createElement(UI.Progress, { value: 50, ariaLabel: 'p' }),
        React.createElement(UI.Spinner, null),
        React.createElement(UI.Skeleton, null),
        React.createElement(UI.EmptyState, { heading: 'Empty' }),
        el(
          UI.Accordion,
          { defaultValue: ['a1'] },
          el(
            UI.AccordionItem,
            { value: 'a1' },
            React.createElement(UI.AccordionTrigger, null, 'Q'),
            React.createElement(UI.AccordionPanel, null, 'A'),
          ),
        ),
        el(
          UI.Collapsible,
          { defaultOpen: true },
          React.createElement(UI.CollapsibleTrigger, null, 'C'),
          React.createElement(UI.CollapsiblePanel, null, 'P'),
        ),
        React.createElement(UI.Stepper, { steps: [{ id: 's1', label: 'One' }] }),
        React.createElement(UI.Carousel, { ariaLabel: 'Slides', slides: [{ id: '1', content: 'Slide 1' }] }),
        React.createElement(UI.ScrollArea, null, 'Scroll'),
        React.createElement(
          UI.ResizableGroup,
          null,
          el(UI.ResizablePanel, { index: 0 }, 'Left'),
          React.createElement(UI.ResizableHandle, { index: 0 }),
          el(UI.ResizablePanel, { index: 1 }, 'Right'),
        ),
        el(UI.MediaFrame, { aspectRatio: '16/9' }, React.createElement('img', { alt: 'img', src: 'x' })),
        React.createElement(UI.Scrim, null),
        // Additional primitives
        React.createElement(UI.Link, { href: '#spec' }, 'Spec'),
        el(UI.VisuallyHidden, null, 'Hidden label'),
        React.createElement(UI.PasswordInput, { 'aria-label': 'Password' }),
        React.createElement(UI.MultiSelect, { options: [{ value: 'a', label: 'Alpha' }], ariaLabel: 'Multi' }),
        React.createElement(UI.TimePicker, { 'aria-label': 'Time' }),
        el(UI.Banner, { variant: 'info' }, 'Notice'),
        el(UI.AppShell, { header: 'Header' }, 'Main'),
        // Wave 7 — Data Visualization
        React.createElement(UI.BarChart, {
          title: 'Throughput',
          summary: 'Throughput rose across Q1-Q3.',
          data: [{ label: 'Q1', value: 80 }, { label: 'Q2', value: 100 }],
        }),
        React.createElement(UI.LineChart, {
          title: 'Velocity',
          summary: 'Velocity stayed linear.',
          series: [{ id: 'v', label: 'Velocity', data: [{ label: 'Jan', value: 10 }, { label: 'Feb', value: 20 }] }],
        }),
        React.createElement(UI.AreaChart, {
          title: 'Load',
          summary: 'Load grew steadily.',
          series: [{ id: 'l', label: 'Load', data: [{ label: 'Jan', value: 40 }, { label: 'Feb', value: 60 }] }],
        }),
        React.createElement(UI.Sparkline, { data: [10, 14, 18], label: 'Latency', value: '18 ms' }),
        // Cluster 2-A
        React.createElement(
          UI.TileStrip,
          { columns: 6 },
          React.createElement(UI.TileStripItem, null, 'Identity'),
          React.createElement(UI.TileStripItem, null, 'Access'),
        ),
        // Cluster 2-B
        React.createElement(
          UI.Marquee,
          null,
          React.createElement('span', null, 'North'),
          React.createElement('span', null, 'Meridian'),
        ),
        React.createElement(
          UI.ScrollStage,
          { runwayVh: 120 },
          React.createElement('div', null, 'Stage'),
        ),
        React.createElement(
          UI.ScrollTrack,
          { showProgress: true },
          React.createElement(UI.ScrollTrackItem, null, 'Step 1'),
        ),
      ),
    );

    const expectedSlots = [
      'meniscus-glass-filter',
      'region',
      'section',
      'stack',
      'cluster',
      'prose',
      'surface',
      'card',
      'card-header',
      'card-body',
      'card-footer',
      'bento-grid',
      'bento-item',
      'split-layout',
      'split-main',
      'split-side',
      'glass-surface',
      'heading',
      'text',
      'badge',
      'status-dot',
      'divider',
      'button',
      'icon-button',
      'toggle-group',
      'toggle',
      'field',
      'field-label',
      'field-description',
      'input',
      'input-group',
      'textarea',
      'number-field',
      'select-trigger',
      'select-value',
      'combobox',
      'checkbox',
      'radio-group',
      'radio-item',
      'switch',
      'slider',
      'input-otp',
      'tag-input',
      'color-picker',
      'calendar',
      'date-picker',
      'date-range-picker',
      'file-dropzone',
      'floating-nav',
      'floating-nav-link',
      'toolbar',
      'split-button',
      'menubar',
      'navigation-menu',
      'sidebar',
      'tabs',
      'tabs-list',
      'tabs-trigger',
      'tabs-indicator',
      'tabs-content',
      'breadcrumb',
      'pagination',
      'dialog-trigger',
      'alert-dialog-trigger',
      'drawer-trigger',
      'popover-trigger',
      'hover-card-trigger',
      'dropdown-menu-trigger',
      'context-menu-trigger',
      'tooltip-trigger',
      'data-table',
      'tree-view',
      'property-inspector',
      'stat',
      'avatar-group',
      'avatar',
      'timeline',
      'code-block',
      'kbd',
      'alert',
      'progress',
      'spinner',
      'skeleton',
      'empty-state',
      'accordion',
      'accordion-item',
      'accordion-trigger',
      'accordion-panel',
      'collapsible',
      'collapsible-trigger',
      'collapsible-panel',
      'stepper',
      'carousel',
      'scroll-area',
      'resizable-group',
      'resizable-panel',
      'resizable-handle',
      'media-frame',
      'scrim',
      'link',
      'visually-hidden',
      'password-input',
      'multi-select',
      'time-picker',
      'banner',
      'app-shell',
      'bar-chart',
      'line-chart',
      'area-chart',
      'sparkline',
      'tile-strip',
      'tile-strip-item',
      'marquee',
      'scroll-stage',
      'scroll-track',
      'scroll-track-item',
    ];

    for (const slot of expectedSlots) {
      assert.ok(html.includes(`data-slot="${slot}"`), `Missing rendered data-slot="${slot}"`);
    }
  });
});

describe('Accessible Field wiring, FloatingNav stacking, and composite ARIA contracts', () => {
  it('Field automatically associates Label htmlFor, Description aria-describedby, and Error aria-invalid', () => {
    const html = render(
      React.createElement(
        UI.Field,
        { invalid: true },
        React.createElement(UI.FieldLabel, null, 'Username'),
        React.createElement(UI.Input, { defaultValue: 'monolith' }),
        React.createElement(UI.FieldDescription, null, 'Pick a unique handle'),
        React.createElement(UI.FieldError, { match: true }, 'Already taken'),
      ),
    );

    const idMatch = html.match(/<input[^>]*\bid="([^"]+)"/);
    assert.ok(idMatch?.[1], 'Input inside Field must receive generated id');
    assert.ok(
      new RegExp(`<label[^>]*\\bfor="${idMatch[1]}"`).test(html),
      'FieldLabel htmlFor must match Input id',
    );
    const descTag = html.match(/<[^>]*\bdata-slot="field-description"[^>]*>/);
    const descMatch = descTag?.[0].match(/\bid="([^"]+)"/);
    assert.ok(descMatch?.[1], 'FieldDescription inside Field must receive generated id');
    const errTag = html.match(/<[^>]*\bdata-slot="field-error"[^>]*>/);
    const errMatch = errTag?.[0].match(/\bid="([^"]+)"/);
    assert.ok(errMatch?.[1], 'FieldError inside invalid Field must receive generated id');
    const describedByMatch = html.match(/<input[^>]*\baria-describedby="([^"]+)"/);
    assert.ok(describedByMatch?.[1], 'Input inside Field must wire aria-describedby');
    const describedByIds = describedByMatch[1].split(/\s+/);
    assert.ok(
      describedByIds.includes(descMatch[1]),
      `Input aria-describedby ("${describedByMatch[1]}") must include FieldDescription id "${descMatch[1]}"`,
    );
    assert.ok(
      describedByIds.includes(errMatch[1]),
      `Input aria-describedby ("${describedByMatch[1]}") must include FieldError id "${errMatch[1]}"`,
    );
    assert.ok(html.includes('aria-invalid="true"'), 'Field invalid must set aria-invalid="true"');
    assert.ok(html.includes('data-slot="field-error"'), 'FieldError must render when invalid');

    const otpHtml = render(
      React.createElement(
        UI.Field,
        { invalid: true },
        React.createElement(UI.FieldLabel, null, 'OTP'),
        React.createElement(UI.InputOTP, null),
      ),
    );
    const otpIdMatch = otpHtml.match(/<input[^>]*\bid="([^"]+)"/);
    assert.ok(otpIdMatch?.[1], 'InputOTP slot 0 inside Field must receive generated id');
    assert.ok(
      new RegExp(`<label[^>]*\\bfor="${otpIdMatch[1]}"`).test(otpHtml),
      'FieldLabel htmlFor must wire to InputOTP first slot',
    );
    assert.ok(otpHtml.includes('aria-invalid="true"'), 'Field invalid must propagate to InputOTP');
  });

  it('FloatingNav omits z-index when sticky={false}, sets --z-header when sticky={true}, and disables collapsed controls', () => {
    const inlineHtml = render(
      React.createElement(UI.FloatingNav, {
        sticky: false,
        brand: 'Monolith',
        links: React.createElement(UI.FloatingNavLink, { href: '#docs' }, 'Docs'),
        switcher: React.createElement('button', { type: 'button' }, 'EN'),
      }),
    );
    assert.ok(!inlineHtml.includes('z-index:var(--z-header)'), 'sticky=false FloatingNav must not inject --z-header');

    const stickyExpandedHtml = render(
      React.createElement(UI.FloatingNav, {
        sticky: true,
        compact: false,
        brand: 'Monolith',
        links: React.createElement(UI.FloatingNavLink, { href: '#docs' }, 'Docs'),
      }),
    );
    assert.ok(stickyExpandedHtml.includes('z-index:var(--z-header)'));
    // When expanded, hamburger wrapper is hidden and hamburger button has tabIndex=-1
    assert.match(
      stickyExpandedHtml,
      /<div\b[^>]*\baria-hidden="true"[^>]*\binert=""[^>]*><div[^>]*><button\b[^>]*aria-label="Toggle navigation menu"[^>]*\btabindex="-1"/i,
      'Expanded FloatingNav must hide hamburger wrapper (aria-hidden + inert) and set tabindex="-1" on the menu toggle button',
    );

    const stickyCompactHtml = render(
      React.createElement(UI.FloatingNav, {
        sticky: true,
        compact: true,
        brand: 'Monolith',
        links: React.createElement(UI.FloatingNavLink, { href: '#docs' }, 'Docs'),
      }),
    );
    assert.match(
      stickyCompactHtml,
      /<div\b[^>]*\baria-hidden="true"[^>]*\binert=""[^>]*><div[^>]*><nav\b[^>]*aria-label="Primary navigation"/i,
      'Collapsed desktop links slot wrapper must set aria-hidden="true" and inert',
    );
  });

  it('Calendar enforces role="grid", gridcell, full-date aria-label, and exactly one roving tab stop', () => {
    const html = render(
      React.createElement(UI.Calendar, {
        defaultMonth: new Date(2026, 4, 1),
        selected: new Date(2026, 4, 10),
        locale: 'en',
      }),
    );

    assert.ok(html.includes('role="grid"'));
    assert.ok(html.includes('role="gridcell"'));
    assert.ok(html.includes('aria-label="May 10, 2026"'), 'the label follows the locale, not a fixed pattern');
    const tabStops = html.match(/<td[^>]*role="gridcell"[^>]*><button[^>]*tabindex="0"/gi) ?? [];
    assert.equal(tabStops.length, 1, 'Calendar must expose exactly 1 roving tabindex="0" day button');
  });

  it('DataTable stickyHeader binds --z-sticky and ToggleGroup bare/multiple omit shell/indicator', () => {
    const tableHtml = render(
      React.createElement(UI.DataTable<{ id: string; v: number }>, {
        columns: [{ id: 'val', header: 'Value', accessor: (r) => r.v, sortable: true }],
        data: [{ id: '1', v: 100 }],
        getRowId: (r) => r.id,
        stickyHeader: true,
      }),
    );
    assert.ok(tableHtml.includes('z-[var(--z-sticky)]'));
    assert.ok(tableHtml.includes('aria-sort="none"'));

    const multiToggleHtml = render(
      React.createElement(
        UI.ToggleGroup,
        { multiple: true, bare: true, defaultValue: ['a'] },
        React.createElement(UI.Toggle, { value: 'a' }, 'A'),
      ),
    );
    assert.ok(!multiToggleHtml.includes('data-slot="toggle-group-indicator"'));
    assert.ok(!multiToggleHtml.includes('border-[var(--border-subtle)] bg-[var(--surface-2)]'));
  });
});

describe('Interruption budget binds the toast stack to the specification', () => {
  it('caps concurrent toasts at the documented stacking limit', () => {
    const doc = readFileSync(
      resolve(testDir, '../../../docs/05-communication/messaging-and-interruption.md'),
      'utf8',
    );
    const documented = Number(
      doc.match(/more than \*\*(\d+) concurrent visible toasts\*\*/)?.[1],
    );
    assert.ok(
      Number.isFinite(documented) && documented > 0,
      'messaging-and-interruption.md must state a stacking limit',
    );

    const source = readFileSync(
      resolve(testDir, '../src/components/wave6-data-feedback/Toast.tsx'),
      'utf8',
    );
    const implemented = Number(source.match(/\blimit = (\d+)/)?.[1]);
    assert.equal(
      implemented,
      documented,
      'ToastProvider default limit must equal the documented stacking limit',
    );
  });
});
