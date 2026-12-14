import * as Phaser from 'phaser'

interface Point {
  x: number
  y: number
}

function outlineFor(color: number): number {
  const red = (color >> 16) & 255
  const green = (color >> 8) & 255
  const blue = color & 255
  const luminance = 0.299 * red + 0.587 * green + 0.114 * blue
  return luminance > 150 ? 0x0b1220 : 0xe2e8f0
}

function poly(g: Phaser.GameObjects.Graphics, points: Point[]): void {
  if (points.length === 0) {
    return
  }
  g.beginPath()
  g.moveTo(points[0].x, points[0].y)
  for (let index = 1; index < points.length; index += 1) {
    g.lineTo(points[index].x, points[index].y)
  }
  g.closePath()
  g.fillPath()
  g.strokePath()
}

export function drawClothingShape(
  g: Phaser.GameObjects.Graphics,
  kind: string,
  color: number,
): void {
  g.clear()
  const outline = outlineFor(color)
  g.fillStyle(color, 1)
  g.lineStyle(3, outline, 0.5)

  switch (kind) {
    case 'shirt':
      g.fillRoundedRect(-22, -22, 44, 52, 6)
      poly(g, [
        { x: -22, y: -18 },
        { x: -40, y: -8 },
        { x: -32, y: 8 },
        { x: -22, y: 2 },
      ])
      poly(g, [
        { x: 22, y: -18 },
        { x: 40, y: -8 },
        { x: 32, y: 8 },
        { x: 22, y: 2 },
      ])
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(-9, -22, 0, -9)
      g.lineBetween(9, -22, 0, -9)
      break
    case 't-shirt':
      g.fillRoundedRect(-23, -20, 46, 48, 6)
      poly(g, [
        { x: -23, y: -18 },
        { x: -38, y: -12 },
        { x: -34, y: 2 },
        { x: -23, y: -2 },
      ])
      poly(g, [
        { x: 23, y: -18 },
        { x: 38, y: -12 },
        { x: 34, y: 2 },
        { x: 23, y: -2 },
      ])
      g.strokeCircle(0, -18, 7)
      break
    case 'jacket':
      g.fillRoundedRect(-22, -22, 44, 58, 6)
      g.fillRect(-36, -18, 14, 40)
      g.fillRect(22, -18, 14, 40)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(0, -18, 0, 36)
      poly(g, [
        { x: -18, y: -22 },
        { x: -2, y: -10 },
        { x: -14, y: -2 },
      ])
      poly(g, [
        { x: 18, y: -22 },
        { x: 2, y: -10 },
        { x: 14, y: -2 },
      ])
      g.fillStyle(outline, 0.8)
      g.fillCircle(0, 8, 2.5)
      g.fillCircle(0, 20, 2.5)
      break
    case 'coat':
      g.fillRoundedRect(-24, -24, 48, 74, 6)
      g.fillRect(-38, -20, 14, 54)
      g.fillRect(24, -20, 14, 54)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(0, -20, 0, 50)
      g.lineBetween(-22, 18, 22, 18)
      g.fillStyle(outline, 0.8)
      g.fillCircle(0, -6, 2.5)
      g.fillCircle(0, 6, 2.5)
      g.fillCircle(0, 28, 2.5)
      break
    case 'sweater':
      g.fillRoundedRect(-24, -22, 48, 54, 8)
      g.fillRoundedRect(-40, -20, 16, 48, 6)
      g.fillRoundedRect(24, -20, 16, 48, 6)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(-22, 24, 22, 24)
      g.lineBetween(-22, 29, 22, 29)
      g.strokeCircle(0, -18, 8)
      break
    case 'hat':
      g.fillEllipse(0, 20, 78, 16)
      g.fillRoundedRect(-24, -26, 48, 38, 8)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(-24, 2, 24, 2)
      break
    case 'cap':
      g.fillCircle(0, -3, 26)
      g.fillRoundedRect(-2, 12, 48, 12, 4)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(-26, 8, 26, 8)
      break
    case 'pants':
      g.fillRect(-22, -26, 44, 12)
      g.fillRoundedRect(-22, -14, 18, 58, 4)
      g.fillRoundedRect(4, -14, 18, 58, 4)
      g.lineStyle(3, outline, 0.8)
      g.lineBetween(0, 14, 0, 32)
      break
    case 'dress':
      g.fillRoundedRect(-16, -26, 32, 30, 6)
      poly(g, [
        { x: -16, y: 2 },
        { x: 16, y: 2 },
        { x: 36, y: 46 },
        { x: -36, y: 46 },
      ])
      g.lineStyle(3, outline, 0.8)
      g.strokeCircle(0, -20, 6)
      break
    case 'skirt':
      g.fillRect(-18, -14, 36, 10)
      poly(g, [
        { x: -18, y: -2 },
        { x: 18, y: -2 },
        { x: 34, y: 40 },
        { x: -34, y: 40 },
      ])
      break
    case 'sock':
      for (const x of [-24, 4]) {
        g.fillRoundedRect(x, -20, 16, 44, 5)
        g.fillRoundedRect(x, 18, 34, 14, 6)
      }
      break
    case 'shoe':
      for (const x of [-26, 4]) {
        g.fillRoundedRect(x, 8, 30, 18, 7)
        g.fillCircle(x + 26, 16, 8)
        g.fillRoundedRect(x, 24, 34, 6, 3)
      }
      break
    case 'glove':
      for (const x of [-24, 4]) {
        g.fillRoundedRect(x, -16, 24, 36, 9)
        g.fillCircle(x + 2, -2, 8)
        g.fillRoundedRect(x + 2, 14, 22, 8, 4)
      }
      break
    case 'scarf':
      g.fillRoundedRect(-12, -38, 24, 74, 8)
      poly(g, [
        { x: -12, y: 30 },
        { x: -26, y: 48 },
        { x: -12, y: 44 },
      ])
      poly(g, [
        { x: 12, y: 30 },
        { x: 26, y: 48 },
        { x: 12, y: 44 },
      ])
      g.lineStyle(3, outline, 0.7)
      g.lineBetween(-12, -22, 12, -22)
      g.lineBetween(-12, -8, 12, -8)
      g.lineBetween(-12, 6, 12, 6)
      g.lineBetween(-12, 20, 12, 20)
      break
    case 'belt':
      g.fillRoundedRect(-44, -9, 88, 18, 4)
      g.lineStyle(3, outline, 0.85)
      g.strokeRect(-10, -13, 20, 26)
      g.lineBetween(0, -13, 0, 13)
      break
    case 'tie':
      g.fillTriangle(0, -34, -9, -20, 9, -20)
      poly(g, [
        { x: -9, y: -18 },
        { x: 9, y: -18 },
        { x: 5, y: 30 },
        { x: 0, y: 40 },
        { x: -5, y: 30 },
      ])
      g.lineStyle(3, outline, 0.6)
      g.lineBetween(-8, -19, 8, -19)
      break
    default:
      g.fillRoundedRect(-22, -22, 44, 44, 8)
      break
  }
}

export function createClothingGraphics(
  scene: Phaser.Scene,
  kind: string,
  color: number,
  scale = 1,
): Phaser.GameObjects.Graphics {
  const graphics = scene.add.graphics()
  drawClothingShape(graphics, kind, color)
  graphics.setScale(scale)
  return graphics
}

export function drawSuitcase(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(x, y)
  g.fillStyle(0x1f2937, 1)
  g.lineStyle(4, 0x94a3b8, 0.8)
  g.fillRoundedRect(-width / 2, -height / 2, width, height, 18)
  g.strokeRoundedRect(-width / 2, -height / 2, width, height, 18)
  g.lineStyle(6, 0x64748b, 1)
  g.beginPath()
  g.arc(0, -height / 2 + 6, width * 0.16, Math.PI, 0, false)
  g.strokePath()
  g.lineStyle(4, 0x475569, 1)
  g.lineBetween(-width * 0.36, -height / 2 + 14, -width * 0.36, height / 2 - 14)
  g.lineBetween(width * 0.36, -height / 2 + 14, width * 0.36, height / 2 - 14)
  g.fillStyle(0xf59e0b, 1)
  g.fillRoundedRect(-18, -6, 36, 14, 4)
  return g
}

export function drawColorBlob(
  scene: Phaser.Scene,
  color: string,
  radius: number,
): Phaser.GameObjects.Arc {
  return scene.add
    .circle(0, 0, radius, Number.parseInt(color.slice(1), 16))
    .setStrokeStyle(3, 0xf8fafc, 0.9)
}
