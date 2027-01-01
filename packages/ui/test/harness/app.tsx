import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Moon, Sun } from 'lucide-react';
import {
  BentoGrid,
  BentoItem,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  FloatingNav,
  FloatingNavLink,
  Heading,
  IconButton,
  MonolithProvider,
  Prose,
  Region,
  Section,
  SplitLayout,
  SplitMain,
  SplitSide,
  Stack,
  Surface,
  Text,
  Toggle,
  ToggleGroup,
} from '@mozole/monolith';
import type { Density, ThemePolarity } from '@mozole/monolith/core';
import { MonolithWordmark } from './brand.tsx';
import { COMPONENT_FIXTURE_MAP, COMPONENT_FIXTURES } from './fixtures.tsx';

function readRoute(): { kind: 'home' | 'scroll' | 'component'; slug?: string } {
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('components/')) {
    const slug = hash.slice('components/'.length);
    if (COMPONENT_FIXTURE_MAP.has(slug)) return { kind: 'component', slug };
  }
  if (hash === 'scroll' || hash.startsWith('scroll/')) {
    return { kind: 'scroll' };
  }
  return { kind: 'home' };
}

function HomeStage() {
  return (
    <Region as="main" style={{ paddingBlock: 'var(--space-block)' }}>
      <Section level={3}>
        <Stack level={2}>
          <Heading step={4} as="h1">Monolith Component Harness</Heading>
          <Prose>
            <Text variant="body">
              Standalone verification stage mounted directly against the compiled package bundle and stylesheet.
            </Text>
          </Prose>
        </Stack>
        <BentoGrid maxColumns={3}>
          <BentoItem weight={2} style={{ padding: 'var(--space-loose)' }}>
            <Heading step={2} as="h2">Concentric Superellipses</Heading>
            <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>
              Hyperbolic corner radii with border-aware diagonal nesting across Editorial and Dense profiles.
            </Text>
          </BentoItem>
          <BentoItem style={{ padding: 'var(--space-loose)' }}>
            <Text variant="label">Coverage</Text>
            <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>
              {COMPONENT_FIXTURES.length} shipped component fixtures
            </Text>
          </BentoItem>
        </BentoGrid>
        <SplitLayout>
          <SplitMain>
            <Card padding="md" elevation={1}>
              <CardHeader>
                <Heading step={2} as="h2">Primary Pane</Heading>
              </CardHeader>
              <CardBody>
                <Text variant="muted">Asymmetric γ : 1 split layout bound to container inline width.</Text>
              </CardBody>
              <CardFooter style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-tight)' }}>
                <Button size="sm" variant="primary">Verify</Button>
              </CardFooter>
            </Card>
          </SplitMain>
          <SplitSide>
            <Surface tier={2} bordered style={{ padding: 'var(--space-loose)' }}>
              <Text variant="label">Inspector Rail</Text>
              <Text variant="muted" style={{ marginTop: 'var(--space-inline)' }}>
                Container-local typography and spacing tokens update continuously.
              </Text>
            </Surface>
          </SplitSide>
        </SplitLayout>
      </Section>
    </Region>
  );
}

function ScrollStage() {
  return (
    <Region as="main" style={{ paddingBlock: 'var(--space-block)' }}>
      <div className="harness-sticky-layout">
        <aside className="harness-sticky-aside">
          <Surface tier={2} bordered style={{ padding: 'var(--space-loose)' }}>
            <Stack level={1}>
              <Text variant="label">Navigation</Text>
              <a href="#components/surface" style={{ color: 'var(--ink-secondary)', textDecoration: 'none' }}>Surface</a>
              <a href="#components/card" style={{ color: 'var(--ink-secondary)', textDecoration: 'none' }}>Card</a>
              <a href="#components/dialog" style={{ color: 'var(--ink-secondary)', textDecoration: 'none' }}>Dialog</a>
            </Stack>
          </Surface>
        </aside>
        <article style={{ minWidth: 0, flex: 1 }}>
          <Stack level={3}>
            <Heading step={3} as="h1">Scroll &amp; Sticky Layout Stage</Heading>
            {Array.from({ length: 12 }, (_, idx) => (
              <Card key={idx} padding="md" elevation={1}>
                <CardHeader>
                  <Heading step={2} as="h2">Section {idx + 1}</Heading>
                </CardHeader>
                <CardBody>
                  <Prose>
                    <Text variant="body">
                      Extended vertical content verifies scroll-morphing FloatingNav condensation, zero-shift
                      scroll locking, and sticky rail docking without horizontal overflow.
                    </Text>
                  </Prose>
                </CardBody>
              </Card>
            ))}
          </Stack>
        </article>
      </div>
    </Region>
  );
}

function HarnessApp() {
  const [theme, setTheme] = useState<ThemePolarity>('dark');
  const [density, setDensity] = useState<Density>('editorial');
  const [route, setRoute] = useState(readRoute);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const fixture = route.kind === 'component' && route.slug ? COMPONENT_FIXTURE_MAP.get(route.slug) : undefined;

  return (
    <MonolithProvider theme={theme} density={density}>
      <div style={{ minHeight: '100vh', background: 'var(--surface-1)', color: 'var(--ink-primary)' }}>
        <MonolithProvider theme={theme} density="editorial">
          <header style={{ position: 'sticky', top: 0, zIndex: 'var(--z-header)', padding: 'var(--space-tight) var(--space-loose)' }}>
            <FloatingNav
              layout="split"
              sticky={false}
              brand={<MonolithWordmark height={15} />}
              switcher={
                <ToggleGroup
                  bare
                  size="sm"
                  variant="subtle"
                  value={[density]}
                  onValueChange={(vals) => {
                    const next = vals[0];
                    if (next === 'editorial' || next === 'dense') setDensity(next);
                  }}
                  aria-label="Density profile"
                >
                  <Toggle value="editorial">Editorial</Toggle>
                  <Toggle value="dense">Dense</Toggle>
                </ToggleGroup>
              }
              links={
                <>
                  <FloatingNavLink href="#" active={route.kind === 'home'}>Home</FloatingNavLink>
                  <FloatingNavLink href="#components/surface" active={route.kind === 'component'}>Components</FloatingNavLink>
                  <FloatingNavLink href="#scroll" active={route.kind === 'scroll'}>Layout</FloatingNavLink>
                </>
              }
              actions={
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                >
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </IconButton>
              }
            />
          </header>
        </MonolithProvider>

        {route.kind === 'home' && <HomeStage />}
        {route.kind === 'scroll' && <ScrollStage />}
        {route.kind === 'component' && fixture && (
          <Region as="main" style={{ paddingBlock: 'var(--space-block)' }}>
            <div id="comp-preview" data-preview-stage data-slug={fixture.slug} className="harness-stage">
              <div data-fixture-stage className="harness-stage-inner">
                {fixture.render()}
              </div>
            </div>
          </Region>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<HarnessApp />);
