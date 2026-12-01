import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } =
    usePWAInstall();
  const { language } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) return null;

  const isVi = language === 'vi';
  const appUrl = typeof window !== 'undefined' ? window.location.href : '';

  const buttonLabel = isVi ? 'Cài về máy' : 'Install App';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3EFE7] border border-[#D6CCBC] hover:border-[#C2593E] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#C2593E] shrink-0" />
          <span className="hidden xs:inline sm:inline">{buttonLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#FAF8F4] border border-[#D6CCBC] hover:border-[#C2593E] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#C2593E] shrink-0" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E6DFD3] rounded-xl p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3
                  id="install-guide-title"
                  className="font-serif text-xl font-semibold text-[#1C1917]"
                >
                  {isVi ? 'Cài Cadence về máy' : 'Install Cadence on your device'}
                </h3>
                <p className="text-xs text-[#57534E] mt-1">
                  {isVi
                    ? 'Mở như ứng dụng độc lập, hoạt động cả khi ngoại tuyến.'
                    : 'Launch like a native app with offline support and local storage.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={isVi ? 'Đóng' : 'Close'}
                className="p-1 text-[#8A8277] hover:text-[#1C1917] rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div className="mb-4 p-3.5 rounded-lg bg-[#FAF8F4] border border-[#E6DFD3] space-y-2.5">
                <p className="text-xs text-[#1C1917] leading-relaxed">
                  {isVi
                    ? 'Trình duyệt không cho phép cài đặt trực tiếp bên trong khung xem trước. Hãy mở Cadence ở một tab trình duyệt riêng trước, sau đó bấm cài đặt:'
                    : 'Browsers block app installation inside embedded previews. Open Cadence in its own browser tab first, then install:'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#C2593E] hover:bg-[#A6472F] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{isVi ? 'Mở tab mới để cài' : 'Open in new tab'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-white hover:bg-[#F3EFE7] border border-[#D6CCBC] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#4B7A5A] shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#8A8277] shrink-0" />
                    )}
                    <span>
                      {copied
                        ? isVi
                          ? 'Đã chép link'
                          : 'Link copied'
                        : isVi
                          ? 'Sao chép đường dẫn'
                          : 'Copy link'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3 text-xs text-[#57534E] leading-relaxed">
              {isIOS ? (
                <div className="p-3.5 rounded-lg border border-[#E6DFD3] bg-[#FAF8F4]/60">
                  <div className="flex items-center gap-2 font-semibold text-[#1C1917] mb-1.5">
                    <Smartphone className="w-4 h-4 text-[#C2593E]" />
                    <span>iPhone / iPad (Safari)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1">
                    {isVi ? (
                      <>
                        <li>Mở đường dẫn Cadence bằng trình duyệt <strong>Safari</strong>.</li>
                        <li>Chạm nút <strong>Chia sẻ (Share)</strong> ở thanh dưới cùng.</li>
                        <li>Chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> → <strong>Thêm</strong>.</li>
                      </>
                    ) : (
                      <>
                        <li>Open Cadence in <strong>Safari</strong>.</li>
                        <li>Tap the <strong>Share</strong> icon in the toolbar.</li>
                        <li>Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>.</li>
                      </>
                    )}
                  </ol>
                </div>
              ) : isAndroid ? (
                <div className="p-3.5 rounded-lg border border-[#E6DFD3] bg-[#FAF8F4]/60">
                  <div className="flex items-center gap-2 font-semibold text-[#1C1917] mb-1.5">
                    <Smartphone className="w-4 h-4 text-[#C2593E]" />
                    <span>Android (Chrome)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1">
                    {isVi ? (
                      <>
                        <li>Mở Cadence trong <strong>Google Chrome</strong> ở tab riêng.</li>
                        <li>Bấm nút <strong>Cài về máy</strong> (hoặc menu <strong>⋮</strong> góc trên phải).</li>
                        <li>Chọn <strong>Cài đặt ứng dụng / Thêm vào màn hình chính</strong>.</li>
                      </>
                    ) : (
                      <>
                        <li>Open Cadence in a standalone <strong>Chrome</strong> tab.</li>
                        <li>Tap <strong>Install App</strong> (or the <strong>⋮</strong> browser menu).</li>
                        <li>Select <strong>Install app / Add to Home screen</strong>.</li>
                      </>
                    )}
                  </ol>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-lg border border-[#E6DFD3] bg-[#FAF8F4]/60">
                    <div className="flex items-center gap-2 font-semibold text-[#1C1917] mb-1.5">
                      <Monitor className="w-4 h-4 text-[#C2593E]" />
                      <span>
                        {isVi
                          ? 'Máy tính (Chrome / Edge / Cốc Cốc)'
                          : 'Desktop (Chrome / Edge)'}
                      </span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1">
                      {isVi ? (
                        <>
                          <li>Mở trang web ở tab trình duyệt riêng (nếu đang ở khung xem trước).</li>
                          <li>
                            Nhấn biểu tượng <strong>Cài đặt (màn hình có mũi tên xuống)</strong> bên phải thanh địa chỉ — hoặc bấm nút <strong>Cài về máy</strong> ở thanh bên.
                          </li>
                          <li>Chọn <strong>Cài đặt (Install)</strong> để đưa Cadence ra màn hình chính / ứng dụng máy tính.</li>
                        </>
                      ) : (
                        <>
                          <li>Open the app in its own browser tab.</li>
                          <li>
                            Click the <strong>Install icon</strong> on the right side of the address bar, or click <strong>Install App</strong> in the sidebar.
                          </li>
                          <li>Confirm <strong>Install</strong> to run Cadence as a standalone desktop app.</li>
                        </>
                      )}
                    </ol>
                  </div>

                  <div className="p-3.5 rounded-lg border border-[#E6DFD3] bg-[#FAF8F4]/60">
                    <div className="flex items-center gap-2 font-semibold text-[#1C1917] mb-1.5">
                      <Smartphone className="w-4 h-4 text-[#C2593E]" />
                      <span>
                        {isVi ? 'Điện thoại (iPhone / Android)' : 'Phone (iPhone / Android)'}
                      </span>
                    </div>
                    <p>
                      {isVi
                        ? 'Sao chép đường dẫn ở trên mở trên điện thoại: dùng Safari → Chia sẻ → Thêm vào MH chính (iPhone) hoặc Chrome → menu ⋮ → Cài đặt ứng dụng (Android).'
                        : 'Open the link on your phone: Safari → Share → Add to Home Screen (iOS) or Chrome → ⋮ menu → Install app (Android).'}
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2 text-xs font-medium text-[#1C1917] bg-[#F3EFE7] hover:bg-[#EAE4D9] border border-[#E6DFD3] rounded-lg transition-colors"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { language } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 bg-[#1C1917] text-[#FAF8F4] px-3.5 py-2 rounded-lg text-xs font-medium shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E59C86] shrink-0" />
      <span>
        {language === 'vi'
          ? 'Đang ngoại tuyến — dữ liệu vẫn được lưu trên trình duyệt.'
          : 'Offline mode — your changes are saved locally.'}
      </span>
    </div>
  );
}
