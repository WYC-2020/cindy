// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/lib/toast', () => ({ toast }));

import { UpdateCheckToggleRow } from '../AboutSection';
import { aboutSettings } from '../AboutSection.settings-search';

function installApi(initial: { autoCheckUpdates?: boolean } = {}) {
  let current: Record<string, unknown> = { autoRelaunchOnIdle: false, ...initial };
  const setAutoUpdateSettings = vi.fn(async (patch: Record<string, unknown>) => {
    current = { ...current, ...patch };
    return current;
  });
  (window as unknown as { electronAPI: Record<string, unknown> }).electronAPI = {
    platform: 'darwin',
    getAutoUpdateSettings: vi.fn(async () => current),
    setAutoUpdateSettings,
  };
  return setAutoUpdateSettings;
}

async function readySwitch() {
  const control = await screen.findByRole('switch', { name: 'settings.about.updateCheckLabel' });
  await waitFor(() => expect((control as HTMLButtonElement).disabled).toBe(false));
  return control;
}

describe('automatic update check setting', () => {
  beforeEach(() => {
    toast.success.mockReset();
    toast.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(window, 'electronAPI');
  });

  it('defaults to on and turns off through the auto-update settings IPC', async () => {
    const setAutoUpdateSettings = installApi();
    render(<UpdateCheckToggleRow />);
    const control = await readySwitch();
    expect(control.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(control);
    await waitFor(() => expect(setAutoUpdateSettings).toHaveBeenCalledWith({ autoCheckUpdates: false }));
    await waitFor(() => expect(control.getAttribute('aria-checked')).toBe('false'));
    expect(toast.success).toHaveBeenCalledWith('settings.about.updateCheckDisabledToast');
  });

  it('shows a stored off state and turns back on', async () => {
    const setAutoUpdateSettings = installApi({ autoCheckUpdates: false });
    render(<UpdateCheckToggleRow />);
    const control = await readySwitch();
    expect(control.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(control);
    await waitFor(() => expect(setAutoUpdateSettings).toHaveBeenCalledWith({ autoCheckUpdates: true }));
    await waitFor(() => expect(control.getAttribute('aria-checked')).toBe('true'));
    expect(toast.success).toHaveBeenCalledWith('settings.about.updateCheckEnabledToast');
  });

  it('reports a failure and keeps the stored state', async () => {
    (window as unknown as { electronAPI: Record<string, unknown> }).electronAPI = {
      platform: 'darwin',
      getAutoUpdateSettings: vi.fn(async () => ({ autoRelaunchOnIdle: false, autoCheckUpdates: true })),
      setAutoUpdateSettings: vi.fn(async () => {
        throw new Error('boom');
      }),
    };
    render(<UpdateCheckToggleRow />);
    const control = await readySwitch();

    fireEvent.click(control);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('boom'));
    expect(control.getAttribute('aria-checked')).toBe('true');
  });

  it('is discoverable from About settings search', () => {
    expect(aboutSettings.updateCheckLabel).toMatchObject({
      tab: 'about',
      titleKey: 'settings.about.updateCheckLabel',
      descriptionKey: 'settings.about.updateCheckDescription',
      targetId: 'settings-search-settings-about-updateCheckLabel',
    });
  });
});
