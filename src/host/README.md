# Host abstraction layer

Injects desktop (Electron) and web capabilities through one interface, so
feature code never checks which runtime it is in.

## Usage

```tsx
import { useHost } from '@/host';

function MyComponent() {
  const host = useHost();
  // host.electronAPI and host.ipcRenderer are null on the web
  if (host?.electronAPI?.someMethod) {
    host.electronAPI.someMethod();
  }
}
```

## Initialization

`main.tsx` creates the host with `createHost()` and provides it through
`HostProvider`. `createHost()` is the only place that reads `window`.

## Future extensions

- If the desktop app moves to another stack (Tauri, native, and so on), only a
  new host implementation is needed.
- A CLI, browser extension, or similar can reuse the same React components with
  a different host injected.
