<template>
  <button
    type="button"
    class="tb-account"
    :class="{ 'signed-in': user, open: popoverOpen }"
    :aria-label="user ? tt.accountOf({ name: user.name }) : tt.signedOutLabel()"
    v-tooltip="user ? user.name : tt.signedOutLabel()"
    @click="popover?.toggle($event)"
  >
    <span class="avatar">
      <img
        v-if="user && !brokenAvatar"
        :src="user.avatarUrl"
        crossorigin="anonymous"
        referrerpolicy="no-referrer"
        alt=""
        @error="brokenAvatar = true"
      />
      <span v-else-if="user" class="initial">{{ user.name.slice(0, 1).toUpperCase() }}</span>
      <i v-else class="mdi mdi-account-circle-outline" aria-hidden="true" />
      <span v-if="user" class="sync-dot" :class="sync.state" aria-hidden="true" />
    </span>
    <span v-if="openCount" class="count" :aria-label="tt.openCount({ n: openCount })">{{
      openCount
    }}</span>
  </button>

  <Popover
    ref="popover"
    class="account-popover"
    @show="popoverOpen = true"
    @hide="popoverOpen = false"
  >
    <div class="account-card">
      <template v-if="user">
        <div class="who">
          <span class="avatar big">
            <img
              v-if="!brokenAvatar"
              :src="user.avatarUrl"
              crossorigin="anonymous"
              referrerpolicy="no-referrer"
              alt=""
              @error="brokenAvatar = true"
            />
            <span v-else class="initial">{{ user.name.slice(0, 1).toUpperCase() }}</span>
          </span>
          <div class="names">
            <div class="name">{{ user.name }}</div>
            <div class="username">@{{ user.username }}</div>
          </div>
        </div>
        <div class="sync-line" :class="sync.state">
          <i :class="syncIcon" aria-hidden="true" />
          <span>{{ syncText }}</span>
          <Button
            v-if="sync.state !== 'syncing'"
            icon="mdi mdi-refresh"
            variant="text"
            severity="secondary"
            size="small"
            rounded
            :aria-label="tt.syncNow()"
            v-tooltip="tt.syncNow()"
            @click="syncNow"
          />
        </div>
      </template>
      <template v-else>
        <div class="pitch">
          <div class="pitch-title">{{ tt.pitchTitle() }}</div>
          <p>{{ tt.pitchText() }}</p>
        </div>
        <Button
          v-if="discordSignInAvailable"
          class="discord-button"
          :label="account.signingIn ? tt.waiting() : tt.signIn()"
          :icon="account.signingIn ? 'pi pi-spin pi-spinner' : 'mdi mdi-discord'"
          :disabled="account.signingIn"
          fluid
          @click="signIn"
        />
        <Button
          v-if="account.signingIn"
          :label="tt.cancel()"
          variant="text"
          severity="secondary"
          size="small"
          fluid
          @click="cancelSignIn"
        />
        <p v-if="!discordSignInAvailable" class="note">
          {{ isDesktopApp ? tt.desktopNote() : tt.notSetUp() }}
        </p>
        <p v-if="errorText" class="error">{{ errorText }}</p>
      </template>

      <Button
        class="checklist-button"
        :label="tt.openChecklist()"
        icon="mdi mdi-playlist-check"
        severity="secondary"
        fluid
        @click="openChecklist"
      >
        <template #default>
          <i class="mdi mdi-playlist-check" aria-hidden="true" />
          <span class="grow">{{ tt.openChecklist() }}</span>
          <span v-if="openCount" class="pill">{{ openCount }}</span>
        </template>
      </Button>

      <Button
        v-if="user"
        :label="tt.signOut()"
        icon="mdi mdi-logout"
        variant="text"
        severity="secondary"
        size="small"
        fluid
        @click="signOut()"
      />
      <p v-if="user" class="privacy">{{ tt.privacy() }}</p>
    </div>
  </Popover>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, useTemplateRef, watch } from 'vue'

import {
  account,
  cancelSignIn,
  currentUser,
  discordSignInAvailable,
  isDesktopApp,
  signIn,
  signOut,
} from '@core/account/discord'
import { openCount, sync, syncNow } from '@core/checklist/store'

import { useRuntimeStore } from '@states/stores'

import { Button, Popover } from 'primevue'

const tt = t.account
const runtimeStore = useRuntimeStore()
const popover = useTemplateRef('popover')
const popoverOpen = ref(false)
const brokenAvatar = ref(false)

const user = currentUser
watch(
  () => user.value?.avatarUrl,
  () => (brokenAvatar.value = false),
)

const syncIcon = computed(
  () =>
    ({
      off: 'mdi mdi-cloud-off-outline',
      syncing: 'pi pi-spin pi-spinner',
      synced: 'mdi mdi-cloud-check-outline',
      error: 'mdi mdi-cloud-alert-outline',
      notConfigured: 'mdi mdi-cloud-cancel-outline',
    })[sync.state],
)
const syncText = computed(() => tt.sync[sync.state]())
const errorText = computed(() => (account.error ? tt.errors[account.error]() : ''))

function openChecklist() {
  popover.value?.hide()
  runtimeStore.dialogShown.checklist = true
}
</script>

<style lang="scss" scoped>
.tb-account {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  height: var(--tb-h);
  padding: 0 0.35rem;
  border: 1px solid var(--tb-border);
  border-radius: 11px;
  background: var(--tb-pill);
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background-color 0.15s;
  &:hover,
  &.open {
    background: var(--p-content-hover-background);
  }
  &:focus-visible {
    outline: 2px solid var(--tb-accent);
    outline-offset: 2px;
  }
  &:not(.signed-in) .avatar {
    background: transparent;
  }
  .count {
    min-width: 1.25rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--tb-accent), transparent 78%);
    color: var(--tb-accent);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.25rem;
  }
}
.avatar {
  position: relative;
  display: grid;
  place-items: center;
  width: calc(var(--tb-h) - 0.6rem);
  height: calc(var(--tb-h) - 0.6rem);
  border-radius: 50%;
  background: var(--p-content-hover-background);
  img {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }
  i {
    font-size: 1.35rem;
    opacity: 0.85;
  }
  .initial {
    font-weight: 700;
    font-size: 0.85rem;
  }
  &.big {
    width: 2.8rem;
    height: 2.8rem;
    flex: none;
    .initial {
      font-size: 1.2rem;
    }
  }
}
.sync-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  border: 2px solid var(--tb-pill, var(--p-content-background));
  background: var(--p-surface-400);
  &.synced {
    background: var(--p-green-500);
  }
  &.syncing {
    background: var(--p-sky-500);
    animation: pulse 1s ease-in-out infinite;
  }
  &.error,
  &.notConfigured {
    background: var(--p-orange-500);
  }
}
// The top bar runs short of room below 1000px; the sync dot still shows the state
@media screen and (max-width: 1000px) {
  .tb-account .count {
    display: none;
  }
}
@keyframes pulse {
  50% {
    opacity: 0.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sync-dot.syncing {
    animation: none;
  }
}

.account-card {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: 17rem;
}
.who {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  .names {
    min-width: 0;
  }
  .name {
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .username {
    font-size: 0.85rem;
    opacity: 0.65;
  }
}
.sync-line {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.15rem 0.2rem 0.15rem 0.6rem;
  border-radius: 8px;
  background: var(--p-content-hover-background);
  font-size: 0.85rem;
  span {
    flex: 1;
  }
  &.synced i {
    color: var(--p-green-500);
  }
  &.error i,
  &.notConfigured i {
    color: var(--p-orange-500);
  }
}
.pitch {
  .pitch-title {
    font-weight: 700;
  }
  p {
    margin: 0.25rem 0 0;
    font-size: 0.85rem;
    opacity: 0.8;
  }
}
.discord-button {
  --p-button-primary-background: #5865f2;
  --p-button-primary-border-color: #5865f2;
  --p-button-primary-hover-background: #4752c4;
  --p-button-primary-hover-border-color: #4752c4;
  --p-button-primary-active-background: #3c45a5;
  --p-button-primary-active-border-color: #3c45a5;
  --p-button-primary-color: #fff;
  --p-button-primary-hover-color: #fff;
  --p-button-primary-active-color: #fff;
}
.checklist-button {
  justify-content: flex-start;
  .grow {
    flex: 1;
    text-align: left;
  }
  .pill {
    padding: 0 0.45rem;
    border-radius: 999px;
    background: color-mix(in srgb, var(--p-primary-color), transparent 78%);
    color: var(--p-primary-color);
    font-size: 0.78rem;
    font-weight: 700;
  }
}
.note,
.privacy {
  margin: 0;
  font-size: 0.78rem;
  opacity: 0.65;
}
.error {
  margin: 0;
  font-size: 0.85rem;
  color: var(--p-orange-500);
}
</style>
