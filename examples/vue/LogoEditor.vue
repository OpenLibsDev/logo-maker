<script>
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

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = defineProps({
  text: { type: String, default: "ACME" },
  color: { type: String, default: "#0d6efd" },
  size: { type: Number, default: 400 },
});
const box = ref(null);

function update() {
  LogoMaker.setCanvasSize(props.size, props.size);
  LogoMaker.setText(props.text);
  LogoMaker.setFillColor(props.color);
}
onMounted(() => { box.value.append(editor()); update(); });
onBeforeUnmount(() => box.value.replaceChildren());
watch(() => [props.text, props.color, props.size], update);

async function download() {
  const svg = await LogoMaker.exportSVG(512);   // SVG markup: a real vector, the text as outlines
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = "logo.svg";
  a.click();
  URL.revokeObjectURL(a.href);
}
</script>

<template>
  <div ref="box" />
  <button @click="download">Download SVG</button>
</template>
