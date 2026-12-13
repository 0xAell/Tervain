import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Vfx } from '../src/render/vfx'
import type { Sim } from '../src/sim/sim'

describe('VFX resource lifecycle', () => {
  it('disposes owned geometry + material of a transient geometry effect', () => {
    const scene = new THREE.Scene()
    const vfx = new Vfx(scene, false)
    // levelup spawns a beam (owned cylinder geometry); its textured ring is skipped
    // without preloaded textures — exactly the no-texture fallback contract.
    vfx.onEvents([{ t: 'levelup', n: 1 }], { px: 1, pz: 2 } as Sim)

    const mesh = scene.children[0] as THREE.Mesh
    expect(mesh).toBeDefined()
    const geometryDispose = vi.spyOn(mesh.geometry, 'dispose')
    const materialDispose = vi.spyOn(mesh.material as THREE.Material, 'dispose')

    vfx.step(1)
    vfx.step(1)

    expect(scene.children).not.toContain(mesh)
    expect(geometryDispose).toHaveBeenCalledOnce()
    expect(materialDispose).toHaveBeenCalledOnce()
  })

  it('textured fx dispose their per-instance material but never the shared texture', () => {
    const scene = new THREE.Scene()
    const vfx = new Vfx(scene, false)
    const tex = new THREE.Texture()
    const texDispose = vi.spyOn(tex, 'dispose')
    ;(vfx as unknown as { tex: Map<string, THREE.Texture> }).tex.set('hit', tex)
    vfx.onEvents([{ t: 'hit', x: 1, z: 2 }], {} as Sim)

    const sprite = scene.children[0] as THREE.Sprite
    expect(sprite).toBeDefined()
    const materialDispose = vi.spyOn(sprite.material, 'dispose')

    vfx.step(1)
    vfx.step(1)

    expect(scene.children).not.toContain(sprite)
    expect(materialDispose).toHaveBeenCalledOnce()
    expect(texDispose).not.toHaveBeenCalled()
  })

  it('disposes projectile geometry and material when the projectile leaves the sim', () => {
    const scene = new THREE.Scene()
    const vfx = new Vfx(scene, false)
    const sim = {
      projs: [{
        id: 7,
        x: 1,
        z: 2,
        vx: 0,
        vz: 0,
        ttl: 1,
        dmg: 1,
        from: 'player',
        r: 0.25,
      }],
    } as Sim
    vfx.syncProjectiles(sim)

    const mesh = scene.children[0] as THREE.Mesh
    const geometryDispose = vi.spyOn(mesh.geometry, 'dispose')
    const materialDispose = vi.spyOn(mesh.material as THREE.Material, 'dispose')

    sim.projs = []
    vfx.syncProjectiles(sim)
    vfx.syncProjectiles(sim)

    expect(scene.children).not.toContain(mesh)
    expect(geometryDispose).toHaveBeenCalledOnce()
    expect(materialDispose).toHaveBeenCalledOnce()
  })

  it('changes an enemy bolt to the player color when a parry reflects it', () => {
    const scene = new THREE.Scene()
    const vfx = new Vfx(scene, false)
    const projectile = {
      id: 8, x: 0, z: 0, vx: 0, vz: 1, ttl: 1, dmg: 10,
      from: 'enemy' as const, r: 0.3,
    }
    const sim = { projs: [projectile] } as Sim
    vfx.syncProjectiles(sim)
    const mesh = scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    const enemyColor = mesh.material.color.getHex()

    ;(projectile as { from: 'enemy' | 'player' }).from = 'player'
    vfx.syncProjectiles(sim)

    expect(mesh.material.color.getHex()).not.toBe(enemyColor)
    expect(mesh.material.color.getHex()).toBe(0x6fe3d4)
  })
})
