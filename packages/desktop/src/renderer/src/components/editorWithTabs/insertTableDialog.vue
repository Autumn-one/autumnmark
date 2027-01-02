<template>
  <el-dialog
    v-model="visible"
    :show-close="false"
    :modal="true"
    class="ag-insert-table-dialog"
    width="454px"
    center
    dir="ltr"
  >
    <template #title>
      <div class="dialog-title">
        {{ t('editor.insertTable.title') }}
      </div>
    </template>
    <el-form
      :model="dimensions"
      :inline="true"
    >
      <el-form-item :label="t('editor.insertTable.rows')">
        <el-input-number
          ref="rowInput"
          v-model="dimensions.rows"
          size="small"
          controls-position="right"
          :min="1"
          :max="30"
        />
      </el-form-item>
      <el-form-item :label="t('editor.insertTable.columns')">
        <el-input-number
          v-model="dimensions.columns"
          size="small"
          controls-position="right"
          :min="1"
          :max="20"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="visible = false">
          {{ t('common.cancel') }}
        </el-button>
        <el-button
          type="primary"
          @click="confirmTable"
        >
          {{ t('common.ok') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { nextTick, reactive, ref, watch } from 'vue'
import type { InputNumberInstance } from 'element-plus'
import { t } from '@/i18n'

const props = defineProps<{ documentId?: string; source?: boolean }>()
const emit = defineEmits<{ insert: [dimensions: { rows: number; columns: number }] }>()
const rowInput = ref<InputNumberInstance | null>(null)
const visible = ref(false)
const defaults = { rows: 4, columns: 3 }
const dimensions = reactive({ ...defaults })
watch([() => props.documentId, () => props.source], () => { visible.value = false })

function open(): void {
  Object.assign(dimensions, defaults)
  visible.value = true
  void nextTick(() => {
    if (visible.value) rowInput.value?.focus()
  })
}

function confirmTable(): void {
  if (!visible.value) return
  visible.value = false
  emit('insert', { ...dimensions })
}

defineExpose({ open })
</script>

<style>
.ag-insert-table-dialog {
  & .el-form--inline {
    display: flex;
    flex-wrap: nowrap;
    justify-content: space-between;
    align-items: center;
  }
  & .el-form--inline .el-form-item {
    margin-right: 0;
  }
  & .el-input-number {
    width: 100px;
    min-width: 0;
  }
  & .el-button {
    font-size: 13px;
    width: 70px;
  }
}
</style>
