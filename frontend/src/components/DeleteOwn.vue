<template>
  <div class="own">
    <span><slot /></span>
    <button type="button" class="delete" @click="open = true"><Icon name="trash" /> Delete it</button>

    <Modal :open="open" title="Delete this sparklet?" @close="open = false">
      <p class="confirm-text">
        The card from <strong>{{ fromName }}</strong> to <strong>{{ toName }}</strong> and its photo will be
        removed. Anyone with the link or QR code will see a “not found” page. This can’t be undone.
      </p>
      <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" @click="open = false">Cancel</button>
        <button type="button" class="btn btn-danger" :disabled="deleting" @click="remove">
          {{ deleting ? 'Deleting…' : 'Delete sparklet' }}
        </button>
      </div>
    </Modal>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'
import Modal from './Modal.vue'
import { api, errorMessage, forgetDeleteKey } from '../lib/api'
import { toast } from '../lib/toast'

const props = defineProps({
  id: { type: String, required: true },
  deleteKey: { type: String, required: true },
  toName: { type: String, default: '' },
  fromName: { type: String, default: '' }
})
const emit = defineEmits(['deleted'])

const open = ref(false)
const deleting = ref(false)
const error = ref('')

const remove = async () => {
  deleting.value = true
  error.value = ''
  try {
    await api.delete(`/api/sparklets/${props.id}`, { headers: { 'X-Delete-Key': props.deleteKey } })
  } catch (err) {
    // 404: already deleted, for example from another tab
    if (err?.response?.status !== 404) {
      error.value = errorMessage(err, 'Couldn’t delete the sparklet. Try again in a moment.')
      deleting.value = false
      return
    }
  }
  forgetDeleteKey(props.id)
  toast('Sparklet deleted', { tone: 'ok' })
  emit('deleted')
}
</script>

<style scoped>
.own {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 0.6rem;
  font-size: 0.875rem;
}

.delete {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.delete svg {
  width: 16px;
  height: 16px;
}

.confirm-text {
  color: var(--ink-2);
}

.alert {
  margin-top: 1rem;
}

.modal-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.25rem;
}
</style>
