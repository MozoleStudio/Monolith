import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import {
  Button, IconButton, Input, MediaFrame, MonolithProvider, Pagination, Popover, PopoverContent,
  PopoverPortal, PopoverPositioner, PopoverTrigger, ResizableGroup, ResizableHandle,
  ResizablePanel, Text, Toast, Toggle,
} from '../src/index.ts';

function Notifications() {
  const { add } = Toast.useToast();
  return <>
    <button id="plain" onClick={() => add({ title: 'Saved' })}>Plain</button>
    <button id="undo" onClick={() => add({ title: 'Archived', actionProps: { children: 'Undo' } })}>Undoable</button>
    <button id="burst" onClick={() => {
      for (let i = 0; i < 5; i++) add({ title: `Saved ${i}` });
    }}>Burst</button>
  </>;
}

function Fields() {
  const [error, setError] = useState(false);
  return <>
    <Input aria-label="Field" invalid={error} />
    <button id="invalidate" onClick={() => setError(true)}>Invalidate</button>
    <Popover>
      <PopoverTrigger>Details</PopoverTrigger>
      <PopoverPortal><PopoverPositioner><PopoverContent>Content</PopoverContent></PopoverPositioner></PopoverPortal>
    </Popover>
  </>;
}

function Fixture({ name }: { name: string }) {
  switch (name) {
    case 'scale': return <div className="monolith-container" id="region">
      <Text variant="label">Label</Text>
    </div>;
    case 'controls': return <div style={{ display: 'flex', gap: 50, padding: 50 }}>
      <Button>Submit</Button>
      <IconButton aria-label="Add" size="xs">+</IconButton>
      <Toggle size="sm">Small</Toggle><Toggle size="lg">Large</Toggle>
    </div>;
    case 'navigation': return <Pagination page={6} totalPages={12} showFirstLast />;
    case 'media': return <MediaFrame overlay={<span id="badge">Duration</span>}><div /></MediaFrame>;
    case 'fields': return <Fields />;
    case 'invalid': return <Input aria-label="Invalid field" invalid />;
    case 'toast': return <Toast.Provider><Notifications /></Toast.Provider>;
    case 'resize': return <ResizableGroup style={{ width: 800, height: 200 }}>
      <ResizablePanel index={0}>Left</ResizablePanel><ResizableHandle index={0} />
      <ResizablePanel index={1}>Right</ResizablePanel>
    </ResizableGroup>;
    default: throw Error(name);
  }
}

const host = document.getElementById('root')!;
createRoot(host).render(<MonolithProvider theme={host.dataset.theme as 'light' | 'dark'} density={host.dataset.density as 'editorial' | 'dense'}>
  <Fixture name={host.dataset.fixture!} />
</MonolithProvider>);
