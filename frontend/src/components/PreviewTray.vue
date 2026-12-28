<template>
  <section class="tray" :class="{ expanded, away: !visible }" aria-label="Quick preview">
    <button type="button" class="tray-bar" :aria-expanded="expanded" aria-controls="preview-tray-body" @click="toggle">
      <Icon name="eye" />
      <span>{{ expanded ? 'Hide preview' : 'Show preview' }}</span>
      <Icon name="chevronUp" class="chevron" />
    </button>
    <div id="preview-tray-body" class="tray-body" :style="{ background }">
      <div class="tray-card">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  visible: { type: Boolean, default: true },
  background: { type: String, default: '' }
})

// Starts open so people notice it, then gets out of the way the first time they scroll down.
// After that (or once they use the button) it only changes when they ask, except that it
// comes back collapsed after making way for the real preview.
const expanded = ref(true)
const SCROLL_SLACK = 8 // px; ignores tiny jitters
let autoCollapse = true
let highestY = 0

const toggle = () => {
  autoCollapse = false
  expanded.value = !expanded.value
}

const onScroll = () => {
  if (!autoCollapse) return
  const y = Math.max(0, window.scrollY) // negative while iOS rubber-bands
  if (y > highestY + SCROLL_SLACK) {
    autoCollapse = false
    expanded.value = false
  } else {
    highestY = Math.min(highestY, y)
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) return
    autoCollapse = false
    expanded.value = false
  }
)

onMounted(() => {
  highestY = Math.max(0, window.scrollY)
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<style scoped>
/* Hidden states use visibility, not display, so the card's entrance doesn't replay each time. */
.tray {
  --bar: 56px;
  --safe: env(safe-area-inset-bottom, 0px);
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  height: calc(var(--bar) + var(--safe));
  overflow: hidden;
  background: var(--surface);
  border-top: 1px solid var(--line);
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -8px 28px -12px rgba(20, 16, 40, 0.3);
  transition: height 0.3s cubic-bezier(0.2, 1, 0.3, 1), transform 0.25s ease, visibility 0.25s;
}

.tray.expanded {
  height: 40vh;
  height: 40dvh;
}

.tray.away {
  transform: translateY(100%);
  visibility: hidden;
}

.tray-bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: var(--bar);
  border: 0;
  background: none;
  font-weight: 650;
  font-size: 0.95rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.tray-bar:focus-visible {
  outline-offset: -4px;
  border-radius: 20px;
}

.tray-bar svg {
  width: 20px;
  height: 20px;
}

.chevron {
  transition: transform 0.25s;
}

.expanded .chevron {
  transform: rotate(180deg);
}

.tray-body {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  padding-bottom: var(--safe);
  overflow: hidden;
  visibility: hidden;
  transition: visibility 0.3s, background-color 0.3s;
}

.expanded:not(.away) .tray-body {
  visibility: visible;
}

/* the card is square; dividing leaves room for its corners at full tilt */
.tray-card {
  width: min(70vw, calc((40vh - var(--bar) - var(--safe) - 1rem) / 1.17));
  width: min(70vw, calc((40dvh - var(--bar) - var(--safe) - 1rem) / 1.17));
}
</style>
