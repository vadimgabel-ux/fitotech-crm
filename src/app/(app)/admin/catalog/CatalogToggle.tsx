'use client';

import { togglePlantActive, toggleModuleActive } from './actions';

export function PlantToggle({ id, active }: { id: string; active: boolean }) {
  return (
    <form action={togglePlantActive} className="inline">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="text-xs text-gray-500 hover:text-gray-900"
        title={active ? 'Archive' : 'Restore'}
      >
        {active ? 'archive' : 'restore'}
      </button>
    </form>
  );
}

export function ModuleToggle({ id, active }: { id: string; active: boolean }) {
  return (
    <form action={toggleModuleActive} className="inline">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="text-xs text-gray-500 hover:text-gray-900"
        title={active ? 'Archive' : 'Restore'}
      >
        {active ? 'archive' : 'restore'}
      </button>
    </form>
  );
}
