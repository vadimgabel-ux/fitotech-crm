import { requireUser } from '@/lib/session';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';

export const dynamic = 'force-dynamic';

// One-time setup instructions for the "Print direct" Automator helper.
// Drops the operator straight from a button click to lpr → Brother PT-P700,
// no system print dialog. Setup is ~5 minutes once per Mac.
export default async function PrintHelperPage() {
  await requireUser();
  return (
    <div>
      <PageHeader
        title="Print direct — установка"
        subtitle="Печать стикера прямо на Brother PT-P700 без системного диалога"
        accent
      />

      <Card className="mb-4">
        <CardBody>
          <p className="text-sm text-gray-700 mb-3">
            Когда дефолтный принтер на Mac — Epson (для счетов), системный диалог печати начинает
            глючить с paper format / orientation на лейбловом Brother. <b>PrintLabel.app</b> обходит диалог
            целиком: одним кликом в CRM → PDF летит прямо в очередь Brother.
          </p>
          <p className="text-sm text-gray-700">
            Установка занимает ~5 минут, один раз на Mac.
          </p>
        </CardBody>
      </Card>

      <ol className="space-y-4 text-sm text-gray-800 list-decimal pl-5 mb-6">
        <li>
          <b>Скачай</b>{' '}
          <a
            href="/print-helper/PrintLabel.app.zip"
            className="text-brand-600 hover:underline font-mono"
          >
            PrintLabel.app.zip
          </a>{' '}
          и распакуй (двойной клик).
        </li>
        <li>
          Перетащи <code className="bg-gray-100 px-1.5 py-0.5 rounded">PrintLabel.app</code> в{' '}
          <code className="bg-gray-100 px-1.5 py-0.5 rounded">/Applications</code>.
        </li>
        <li>
          <b>Сними карантин</b> — на Big Sur / Monterey macOS помечает скачанные приложения как
          «поврежденные», пока не сбросишь атрибут. В Терминале:
          <pre className="bg-gray-900 text-gray-100 text-xs p-3 rounded-lg mt-2 overflow-x-auto">
xattr -cr /Applications/PrintLabel.app
          </pre>
          После этого <code className="bg-gray-100 px-1.5 py-0.5 rounded">PrintLabel.app</code> запустится нормально.
        </li>
        <li>
          <b>Первый запуск</b>: правый клик на <code className="bg-gray-100 px-1.5 py-0.5 rounded">PrintLabel.app</code> → <b>«Открыть»</b>.
          Если macOS-Gatekeeper всё ещё ругается — повтори правый клик + Открыть и подтверди.
          Окно само закроется. Это нужно сделать один раз.
        </li>
        <li>
          Открой <a href="/cartridges?view=inventory" className="text-brand-600 hover:underline">Cartridges → Inventory</a>,
          выбери любой batch, жми <b>«⚡ Print direct»</b>.
        </li>
        <li>
          Браузер один раз спросит <b>«Открыть в PrintLabel?»</b> — поставь галку{' '}
          <b>«Всегда разрешать»</b> и подтверди.
        </li>
        <li>
          Получишь уведомление macOS: <i>«Стикер ушёл на Brother PT-P700»</i>. Принтер пишет.
        </li>
      </ol>

      <Card className="mb-4 border-amber-200 bg-amber-50">
        <CardBody>
          <div className="font-semibold text-amber-900 mb-2">Если что-то пошло не так</div>
          <ul className="text-sm text-amber-900 space-y-1 list-disc pl-5">
            <li>
              <b>Не печатает / тишина</b> — проверь в Терминале:{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded">lpstat -p Brother_PT_P700</code>.
              Если имя другое — скажи мне, перекомпилю .app.
            </li>
            <li>
              <b>Принтер офлайн</b> — подключи USB-кабель Brother к Mac, дождись зелёного индикатора в{' '}
              <i>System Settings → Printers & Scanners</i>.
            </li>
            <li>
              <b>Очередь застряла</b> — открой <i>Printers & Scanners → Brother → Open Print Queue</i>,
              удали зависшие задания.
            </li>
            <li>
              <b>Custom URL не открывается</b> — в Системных настройках → «Конфиденциальность и безопасность»
              → разреши PrintLabel.app в разделе «Безопасность» (если Gatekeeper заблокировал).
            </li>
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="font-semibold mb-2">Что под капотом</div>
          <p className="text-sm text-gray-700 mb-2">
            CRM генерирует подписанный URL (HMAC, TTL 1 ч) на PDF стикера и оборачивает его в
            <code className="bg-gray-100 px-1.5 py-0.5 rounded mx-1">fitotech-print://&lt;base64&gt;</code>.
          </p>
          <p className="text-sm text-gray-700 mb-2">
            macOS открывает PrintLabel.app (AppleScript), которая декодирует URL, скачивает PDF через{' '}
            <code className="bg-gray-100 px-1.5 py-0.5 rounded">curl</code> и шлёт его командой{' '}
            <code className="bg-gray-100 px-1.5 py-0.5 rounded">lpr -P Brother_PT_P700</code>.
          </p>
          <p className="text-sm text-gray-700">
            Никакого системного диалога, никакого выбора paper format. Дефолтный принтер можно оставить
            каким угодно — Brother получает задание напрямую.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
