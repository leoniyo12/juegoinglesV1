import * as Phaser from 'phaser'

export const CORRECTION_MS = 2800

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const active = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>()

export function showCorrection(
  scene: Phaser.Scene,
  english: string,
  spanish: string,
  durationMs = CORRECTION_MS,
  onDone?: () => void,
): Phaser.GameObjects.Container {
  const previous = active.get(scene)
  if (previous) {
    previous.destroy(true)
  }

  const container = scene.add.container(270, 480).setDepth(950).setAlpha(0)
  const bg = scene.add.graphics()
  bg.fillStyle(0x0b1220, 0.97)
  bg.fillRoundedRect(-230, -100, 460, 200, 22)
  bg.lineStyle(3, 0xef4444, 0.9)
  bg.strokeRoundedRect(-230, -100, 460, 200, 22)

  const label = scene.add
    .text(0, -72, 'La respuesta correcta era:', {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fca5a5',
    })
    .setOrigin(0.5)

  const englishText = scene.add
    .text(0, -24, english, {
      fontFamily: FONT,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#f8fafc',
      align: 'center',
      wordWrap: { width: 410, useAdvancedWrap: true },
    })
    .setOrigin(0.5)

  const spanishText = scene.add
    .text(0, 42, spanish, {
      fontFamily: FONT,
      fontSize: '20px',
      color: '#cbd5e1',
      align: 'center',
      wordWrap: { width: 410, useAdvancedWrap: true },
    })
    .setOrigin(0.5)

  container.add([bg, label, englishText, spanishText])
  active.set(scene, container)
  scene.tweens.add({ targets: container, alpha: 1, duration: 120 })

  scene.time.delayedCall(durationMs, () => {
    if (active.get(scene) === container) {
      active.delete(scene)
      container.destroy(true)
    }
    onDone?.()
  })

  return container
}
