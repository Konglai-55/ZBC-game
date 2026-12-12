"use client";

import { useEffect, useRef, useState } from "react";
import type { DownloadSource, Game } from "@/lib/types";
import { Icon } from "@/components/icon";
import { reportActivity } from "@/components/site-activity";
import { isManagedMediaUrl, mediaUrl } from "@/lib/media-url";
import { formatGameDate } from "@/lib/data";
import { isDownloadAvailable, isDownloadShareUrl } from "@/lib/download-source";

const gameDownloadNotice = "请使用手机网盘App客户端扫码，并将资源转存至个人网盘后再下载，避免任务失效、文件不全、无法安装游戏等问题";

function ProviderIcon({ id }: { id: DownloadSource["id"] }) {
  const logo = id === "quark" ? "quark.svg" : id === "baidu" ? "baidu-pan.svg" : id === "xunlei" ? "xunlei.svg" : "mobile-cloud.svg";
  return <span className={`provider-icon provider-icon--${id}`}><img src={mediaUrl(`/brand/${logo}`)} alt="" aria-hidden="true" /></span>;
}

type DownloadPanelProps = { game: Game } | { resourceId: string; title: string; updated: string; size: string; downloads: DownloadSource[] };

export function DownloadPanel(props: DownloadPanelProps) {
  const details = "game" in props
    ? { title: `${props.game.title} 免安装中文版`, updated: props.game.publishedAt ? formatGameDate(new Date(props.game.publishedAt)) : props.game.updated, size: props.game.size, downloads: props.game.downloads }
    : props;
  const mode = "game" in props ? props.game.textLinks : "all";
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    if (mode !== "mobile") return;
    const query = window.matchMedia("(max-width: 760px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [mode]);
  const showLinks = mode === "mobile" ? mobile : mode !== "off";
  const availableDownloads = details.downloads.filter(source =>
    isDownloadAvailable(source) && (showLinks || source.qrCode)
  );
  const [selected, setSelected] = useState<DownloadSource | null>(null);
  const [qrShareUrl, setQrShareUrl] = useState<string>();
  const [copied, setCopied] = useState<"code" | "link">();
  const [manualCopy, setManualCopy] = useState<{ label: string; value: string }>();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const qrToRead = showLinks && selected?.qrCode && !selected.shareUrl && isManagedMediaUrl(selected.qrCode)
    ? mediaUrl(selected.qrCode) : undefined;
  const shareUrl = showLinks && (selected?.shareUrl || qrShareUrl);
  const readingQr = Boolean(qrToRead && qrShareUrl === undefined);

  useEffect(() => {
    if (selected && !selected.qrCode && !showLinks) {
      setSelected(null);
      return;
    }
    const dialog = dialogRef.current;
    if (!selected || !dialog) return;
    dialog.showModal();
    document.body.classList.add("modal-open");
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      document.body.classList.remove("modal-open");
    };
  }, [selected, showLinks]);

  useEffect(() => {
    if (!qrToRead) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = qrToRead;
    let pending = true;
    function finish(url: string) {
      if (!pending) return;
      pending = false;
      window.clearTimeout(timeout);
      setQrShareUrl(url);
    }
    const timeout = window.setTimeout(() => finish(""), 8000);
    // Use a CORS-enabled copy for decoding so the visible QR can still render if pixel access fails.
    Promise.all([image.decode(), import("jsqr")]).then(([, { default: decodeQr }]) => {
      if (!pending) return;
      const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) return finish("");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      let payload = decodeQr(pixels.data, pixels.width, pixels.height);
      if (!payload) {
        // Some legacy QR images use a light gradient that the default decoder treats as background.
        for (let offset = 0; offset < pixels.data.length; offset += 4) {
          const luminance = pixels.data[offset] * 0.2126 + pixels.data[offset + 1] * 0.7152 + pixels.data[offset + 2] * 0.0722;
          const value = luminance < 200 ? 0 : 255;
          pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = value;
        }
        payload = decodeQr(pixels.data, pixels.width, pixels.height, { inversionAttempts: "dontInvert" });
      }
      const url = payload?.data.trim() ?? "";
      finish(isDownloadShareUrl(url) ? url : "");
    }).catch(() => finish(""));
    return () => {
      pending = false;
      window.clearTimeout(timeout);
      image.removeAttribute("src");
    };
  }, [qrToRead, selected]);

  function startDownload(source: DownloadSource, trigger: HTMLButtonElement) {
    triggerButtonRef.current = trigger;
    setCopied(undefined);
    setManualCopy(undefined);
    setQrShareUrl(undefined);
    setSelected(source);
    reportActivity("game" in props
      ? { type: "download", kind: "game", id: props.game.slug, provider: source.id }
      : { type: "download", kind: "resource", id: props.resourceId, provider: source.id });
  }

  function closeDownload() {
    setSelected(null);
    window.requestAnimationFrame(() => triggerButtonRef.current?.focus());
  }

  async function copy(kind: "code" | "link", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setManualCopy(undefined);
    } catch {
      setCopied(undefined);
      setManualCopy({ label: kind === "link" ? "网盘链接" : "提取码", value });
    }
  }

  return (
    <>
      <div className="download-panel">
        <div className="download-panel__head">
          <span className="download-panel__mark"><Icon name="cpu" size={21} /></span>
          <div><h3>{details.title}</h3><p>{"game" in props ? "上架时间" : "更新时间"}：<strong>{details.updated}</strong> · {"game" in props ? "游戏大小" : "文件大小"} {details.size}</p></div>
        </div>
        <div className="download-panel__alerts">
          <p><Icon name="cloud" size={17} />{"game" in props
            ? gameDownloadNotice
            : "请使用手机网盘 App 扫码，将文件转存至个人网盘后再下载，避免下载限速。"}</p>
        </div>
        <div className="download-sources">
          {availableDownloads.length > 0 ? availableDownloads.map((source) => (
            <div className="download-source" key={source.id}>
              <ProviderIcon id={source.id} />
              <div><strong>{source.name}</strong>{source.recommended && <span className="recommend-pill">推荐</span>}{source.code && <small>提取码：{source.code}</small>}</div>
              <button type="button" onClick={(event) => startDownload(source, event.currentTarget)}>下载 <Icon name="arrow-right" size={16} /></button>
            </div>
          )) : <p className="download-sources__empty">暂无可用下载线路，请联系管理员补充。</p>}
        </div>
        <p className="download-panel__notice"><Icon name="warning" size={18} />下载后解压报错大概率是解压软件问题，建议优先使用官方稳定版本的解压工具。</p>
      </div>
      {selected && <dialog className="download-modal" ref={dialogRef} aria-labelledby="download-modal-title"
        onCancel={event => { event.preventDefault(); closeDownload(); }}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) closeDownload();
        }}>
        <header className="download-modal__heading">
          <ProviderIcon id={selected.id} />
          <h2 id="download-modal-title">{selected.qrCode ? "下载前，请先扫码转存" : `转存至${selected.name}`}</h2>
          <button className="modal-close" ref={closeButtonRef} type="button" aria-label="关闭弹窗" onClick={closeDownload}><Icon name="x" /></button>
        </header>
        {selected.qrCode && <div className="download-modal__scan-layout">
          <div className="download-qr"><span className="download-qr__recommend">推荐扫码</span><img src={mediaUrl(selected.qrCode)} alt={`${selected.name}二维码`} /></div>
          <p className="download-modal__lead">请优先使用<strong>手机扫码</strong>，将资源保存到<strong>自己的网盘</strong>。</p>
          <p className="download-modal__scan-tip">转存后再下载，可降低<strong>文件损坏或一致性校验失败</strong>的概率。</p>
        </div>}
        {!selected.qrCode && <p className="download-modal__lead">打开网盘链接，转存至个人网盘后再下载。</p>}
        {selected.code && <div className="copy-box"><span>提取码 <strong>{selected.code}</strong></span><button type="button" onClick={() => copy("code", selected.code!)} aria-live="polite"><Icon name={copied === "code" ? "check" : "copy"} size={16} />{copied === "code" ? "已复制" : "复制"}</button></div>}
        {shareUrl ? <>
          {selected.qrCode && <p className="download-modal__alternatives">其他转存方式</p>}
          <div className="download-redirect-actions">
            <a className="button button--primary" href={shareUrl} target="_blank" rel="noopener noreferrer"><Icon name="external" size={17} />打开网盘</a>
            <button className="button button--secondary" type="button" onClick={() => copy("link", shareUrl)} aria-live="polite"><Icon name={copied === "link" ? "check" : "copy"} size={17} />{copied === "link" ? "已复制链接" : "复制链接"}</button>
          </div>
        </> : readingQr ? <p className="download-modal__link-status" role="status">正在读取网盘链接…</p>
          : <button className="button button--secondary download-modal__dismiss" type="button" onClick={closeDownload}>关闭</button>}
        {manualCopy && (showLinks || manualCopy.label === "提取码") && <label className="download-modal__manual-copy">可手动复制{manualCopy.label}<input readOnly value={manualCopy.value} onFocus={event => event.currentTarget.select()} /></label>}
      </dialog>}
    </>
  );
}
