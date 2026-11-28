'use client';

import { useActionState, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { cn } from '@/lib/cn';
import { plantIcon } from '@/lib/plant-icon';
import { createHarvest } from './actions';

type Module = { id: string; code: string; experimental: boolean };
type Shelf = { id: string; moduleId: string; number: number };
type Plant = { id: string; name: string; category: 'HERB' | 'MICROGREEN' | 'OTHER' };

const STEPS = ['Where', 'Plant', 'Amount'] as const;
type Step = (typeof STEPS)[number];

function StepDots({ current }: { current: Step }) {
  return (
    <div className="flex items-center justify-center gap-3 mb-6">
      {STEPS.map((s, i) => {
        const currentIdx = STEPS.indexOf(current);
        const passed = i < currentIdx;
        const active = i === currentIdx;
        return (
          <div key={s} className="flex items-center gap-3">
            <div
              className={cn(
                'flex flex-col items-center gap-1',
                passed || active ? 'text-brand-700' : 'text-gray-500',
              )}
            >
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold',
                  passed && 'bg-brand-600 text-white',
                  active && 'bg-brand-700 text-white shadow-md',
                  !passed && !active && 'bg-gray-100',
                )}
              >
                {passed ? '✓' : i + 1}
              </div>
              <span className="text-xs font-medium">{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn('w-6 h-0.5', passed ? 'bg-brand-400' : 'bg-gray-200')}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function HarvestWizard({
  modules,
  shelves,
  plants,
  today,
}: {
  modules: Module[];
  shelves: Shelf[];
  plants: Plant[];
  today: string;
}) {
  const router = useRouter();
  const [error, formAction, pending] = useActionState(createHarvest, null);

  const [step, setStep] = useState<Step>('Where');
  const [moduleId, setModuleId] = useState('');
  const [shelfId, setShelfId] = useState('');
  const [plantId, setPlantId] = useState('');

  const shelvesForModule = useMemo(
    () => shelves.filter((s) => s.moduleId === moduleId),
    [shelves, moduleId],
  );

  const selectedModule = modules.find((m) => m.id === moduleId);
  const selectedPlant = plants.find((p) => p.id === plantId);

  const canNext =
    (step === 'Where' && moduleId && shelfId) ||
    (step === 'Plant' && plantId);

  function goTo(s: Step) {
    setStep(s);
  }
  function next() {
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  }
  function back() {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
    else router.back();
  }

  const herbs = plants.filter((p) => p.category === 'HERB');
  const micro = plants.filter((p) => p.category === 'MICROGREEN');
  const other = plants.filter((p) => p.category === 'OTHER');

  return (
    <div>
      <StepDots current={step} />

      {step === 'Where' && (
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="mb-0">Module</Label>
              {selectedModule && (
                <span className="text-sm text-brand-700 font-medium">{selectedModule.code}</span>
              )}
            </div>
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Main</div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-4">
              {modules
                .filter((m) => !m.experimental)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setModuleId(m.id);
                      setShelfId('');
                    }}
                    className={cn(
                      'h-12 rounded-xl font-semibold text-sm transition-all',
                      moduleId === m.id
                        ? 'bg-brand-700 text-white shadow-md motion-safe:scale-105'
                        : 'bg-gray-100 text-gray-700 active:bg-gray-200',
                    )}
                  >
                    {m.code}
                  </button>
                ))}
            </div>
            {modules.some((m) => m.experimental) && (
              <>
                <div className="text-xs text-amber-700 uppercase tracking-wide mb-2">
                  Experimental
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {modules
                    .filter((m) => m.experimental)
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setModuleId(m.id);
                          setShelfId('');
                        }}
                        className={cn(
                          'h-12 rounded-xl font-semibold text-sm transition-all',
                          moduleId === m.id
                            ? 'bg-amber-700 text-white shadow-md motion-safe:scale-105'
                            : 'bg-amber-50 text-amber-800 active:bg-amber-100',
                        )}
                      >
                        {m.code}
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>

          {moduleId && (
            <div>
              <Label className="mb-2">Shelf</Label>
              <div className="grid grid-cols-3 gap-2">
                {shelvesForModule.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShelfId(s.id)}
                    className={cn(
                      'h-16 rounded-xl font-display font-bold text-xl transition-all',
                      shelfId === s.id
                        ? 'bg-brand-700 text-white shadow-md motion-safe:scale-105'
                        : 'bg-gray-100 text-gray-800 active:bg-gray-200',
                    )}
                  >
                    {s.number}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {step === 'Plant' && (
        <div className="space-y-5">
          {herbs.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Herbs</div>
              <div className="grid grid-cols-2 gap-2">
                {herbs.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlantId(p.id)}
                    className={cn(
                      'h-20 rounded-xl font-medium text-sm flex flex-col items-center justify-center gap-1 transition-all',
                      plantId === p.id
                        ? 'bg-brand-700 text-white shadow-md scale-[1.02]'
                        : 'bg-gray-100 text-gray-800 active:bg-gray-200',
                    )}
                  >
                    <span className="text-2xl leading-none">{plantIcon(p.name, p.category)}</span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {micro.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Microgreens</div>
              <div className="grid grid-cols-2 gap-2">
                {micro.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlantId(p.id)}
                    className={cn(
                      'h-20 rounded-xl font-medium text-sm flex flex-col items-center justify-center gap-1 transition-all',
                      plantId === p.id
                        ? 'bg-brand-700 text-white shadow-md scale-[1.02]'
                        : 'bg-gray-100 text-gray-800 active:bg-gray-200',
                    )}
                  >
                    <span className="text-2xl leading-none">{plantIcon(p.name, p.category)}</span>
                    <span className="text-xs leading-tight px-1 text-center">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {other.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Other</div>
              <div className="grid grid-cols-2 gap-2">
                {other.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlantId(p.id)}
                    className={cn(
                      'h-20 rounded-xl font-medium text-sm flex flex-col items-center justify-center gap-1 transition-all',
                      plantId === p.id
                        ? 'bg-brand-700 text-white shadow-md scale-[1.02]'
                        : 'bg-gray-100 text-gray-800 active:bg-gray-200',
                    )}
                  >
                    <span className="text-2xl leading-none">🌱</span>
                    <span className="text-xs leading-tight px-1 text-center">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {step === 'Amount' && (
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="moduleId" value={moduleId} />
          <input type="hidden" name="shelfId" value={shelfId} />
          <input type="hidden" name="plantTypeId" value={plantId} />

          <div className="rounded-xl bg-brand-50/50 border border-brand-100 p-3 text-sm flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{selectedModule?.code}</span>
            <span className="text-gray-500">·</span>
            <span>Shelf {shelvesForModule.find((s) => s.id === shelfId)?.number}</span>
            <span className="text-gray-500">·</span>
            <span className="text-lg">{selectedPlant ? plantIcon(selectedPlant.name, selectedPlant.category) : ''}</span>
            <span>{selectedPlant?.name}</span>
          </div>

          <div>
            <Label htmlFor="weightKg">Weight (kg)</Label>
            <Input
              id="weightKg"
              name="weightKg"
              type="number"
              inputMode="decimal"
              step="0.001"
              min="0.001"
              placeholder="0.250"
              autoFocus
              required
              className="h-14 text-xl text-center tabular-nums"
            />
          </div>

          <div>
            <Label htmlFor="harvestedAt">Date</Label>
            <Input id="harvestedAt" name="harvestedAt" type="date" defaultValue={today} required />
          </div>

          <div>
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input id="notes" name="notes" type="text" placeholder="Anything worth remembering" />
          </div>

          <div aria-live="assertive">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 max-w-prose"
              >
                {error}
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={back}
              disabled={pending}
            >
              ◂ Back
            </Button>
            <Button type="submit" size="lg" className="flex-1" disabled={pending}>
              {pending ? 'Saving…' : 'Save harvest ✓'}
            </Button>
          </div>
        </form>
      )}

      {step !== 'Amount' && (
        <div className="flex gap-2 pt-6 mt-2">
          <Button type="button" variant="secondary" size="lg" onClick={back}>
            {STEPS.indexOf(step) === 0 ? 'Cancel' : '◂ Back'}
          </Button>
          <Button
            type="button"
            size="lg"
            className="flex-1"
            onClick={next}
            disabled={!canNext}
          >
            Next ▸
          </Button>
        </div>
      )}

      {/* Quick jump for desktop — let them click on passed steps */}
      <div className="hidden sm:flex gap-1 justify-center text-xs text-gray-500 mt-4">
        {STEPS.map((s, i) => {
          const passed = i < STEPS.indexOf(step);
          return passed ? (
            <button
              key={s}
              type="button"
              onClick={() => goTo(s)}
              className="hover:text-brand-700"
            >
              ← {s}
            </button>
          ) : null;
        })}
      </div>
    </div>
  );
}
