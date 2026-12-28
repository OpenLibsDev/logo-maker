<script module>
  import LogoMaker from "@openlibsdev/logo-maker";

  // LogoMaker is one editor per page and starts once: make its canvas once and move it into whichever
  // LogoEditor is on screen (a remount must not start it again)
  let host = null;
  function editor() {
    if (!host) {
      host = document.createElement("div");
      const canvas = document.createElement("canvas");
      host.append(canvas);
      LogoMaker.init({ canvas });
      LogoMaker.addHeading();
    }
    return host;
  }
</script>

<script>
  let { text = "ACME", color = "#0d6efd", size = 400 } = $props();
  let box;

  $effect(() => {
    const el = box;
    el.append(editor());
    return () => el.replaceChildren();
  });

  $effect(() => {
    LogoMaker.setCanvasSize(size, size);
    LogoMaker.setText(text);
    LogoMaker.setFillColor(color);
  });

  async function download() {
    const svg = await LogoMaker.exportSVG(512);   // SVG markup: a real vector, the text as outlines
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = "logo.svg";
    a.click();
    URL.revokeObjectURL(a.href);
  }
</script>

<div bind:this={box}></div>
<button onclick={download}>Download SVG</button>
