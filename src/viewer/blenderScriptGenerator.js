import { ANIMATION_CATALOG, applyAnimationPose } from '../animations/playerAnimations.js';
import { createNbuOfficialPlayer } from '../models/playerNbuModel.js';

const BONE_KEYS = [
  'hips',
  'abdomen',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'elbowL',
  'wristL',
  'shoulderR',
  'elbowR',
  'wristR',
  'hipL',
  'kneeL',
  'ankleL',
  'hipR',
  'kneeR',
  'ankleR',
];

const round4 = (n) => Math.round((n || 0) * 10000) / 10000;

/**
 * Amostra todas as animacoes oficiais do NBU em tempo real a partir do rig procedural
 * e gera um script Python (.py) 100% nativo para o Blender (sem plugins, sem Rigify!).
 */
export function generateBlenderPythonScript(fps = 20) {
  // Instancia rig temporario leve apenas para amostrar as poses exatas de cada frame
  const temp = createNbuOfficialPlayer({
    clubKey: 'UFR-JETS',
    skinToneKey: 'busto',
    hairStyle: 'raspado',
    hairColorKey: 'preto',
    expression: 'focado',
  });
  const rig = temp.rig;

  const animData = {};
  for (const meta of ANIMATION_CATALOG) {
    const totalFrames = Math.max(4, Math.round(meta.duration * fps));
    const frames = [];
    for (let f = 0; f <= totalFrames; f++) {
      const t = f / totalFrames;
      applyAnimationPose(rig, meta.id, t, { autoExpression: false, moveSpeed: 1.0 });

      const bones = {};
      for (const key of BONE_KEYS) {
        const obj = key === 'chest' ? rig.chest || rig.torso : rig[key];
        if (!obj) continue;
        bones[key] = [round4(obj.rotation.x), round4(obj.rotation.y), round4(obj.rotation.z)];
      }
      frames.push({
        f: f + 1,
        ry: round4(rig.root.position.y),
        rrot: round4(rig.root.rotation.y),
        hy: round4(rig.hips.position.y - 0.88),
        hz: round4(rig.hips.position.z),
        b: bones,
      });
    }
    animData[meta.id] = {
      dur: meta.duration,
      loop: Boolean(meta.loop),
      frames,
    };
  }

  // Limpar geometrias temporarias
  temp.group.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m && m.map) m.map.dispose();
        if (m) m.dispose();
      });
    }
  });

  const jsonPayload = JSON.stringify(animData);

  return `# -*- coding: utf-8 -*-
"""
===============================================================================
NBU — NOVO BASQUETE UNIVERSITARIO | AUTO-RIG & AUTO-ANIMADOR BLENDER (NATIVO)
===============================================================================
Como usar no Blender (3.6, 4.x ou superior — ZERO plugins necessarios!):
  1. Importe seu modelo humanoide (em T-Pose, com ou sem esqueleto/Armature).
  2. (Opcional) Selecione o modelo ou a Armature na viewport.
  3. Abra a aba "Scripting" -> "Abrir" -> escolha este arquivo (.py).
  4. Clique em "Run Script" (botao Play).
  5. O script detecta automaticamente:
     - Se JA TEM ARMATURE (Mixamo, Rigify, Humanoid, etc.): mapeia os ossos e
       grava todas as ${ANIMATION_CATALOG.length} animacoes do NBU em Actions + NLA Tracks!
     - Se for SO MALHA LIMPA (sem ossos, em T-Pose): cria uma Armature nativa
       proporcional a altura da malha, aplica Automatic Weights e grava todas
       as ${ANIMATION_CATALOG.length} animacoes com os nomes exatos do jogo!
  6. Exporte em: Arquivo -> Exportar -> glTF 2.0 (.glb) (com NLA Tracks ativo).
  7. Importe o .glb no Estudio 3D do NBU e jogue com seu personagem animado!
===============================================================================
"""

import bpy
import json
import math
from mathutils import Vector, Euler, Matrix

# --- CONFIGURACOES RAPIDAS ---
FPS = ${fps}
AUTO_DETECT_ARM_POSE = True  # Mede automaticamente T-Pose / A-Pose de cada ombro e abaixa na medida exata!

# Dicionario de apelidos comuns para detectar automaticamente rigs Mixamo, Rigify, RPM, Unreal e NBU
BONE_ALIASES = {
    "hips":      ["hips", "mixamorig:hips", "pelvis", "root", "hip"],
    "abdomen":   ["abdomen", "spine", "mixamorig:spine", "spine_01", "spine.001"],
    "chest":     ["chest", "spine2", "spine1", "mixamorig:spine2", "mixamorig:spine1", "spine_02", "spine.002", "spine.003", "torso"],
    "neck":      ["neck", "mixamorig:neck", "neck_01", "spine.004"],
    "head":      ["head", "mixamorig:head", "spine.006"],
    "shoulderL": ["shoulderl", "leftarm", "mixamorig:leftarm", "upper_arm.l", "upperarm_l", "leftupperarm", "arm.l", "l_upperarm"],
    "elbowL":    ["elbowl", "leftforearm", "mixamorig:leftforearm", "forearm.l", "lowerarm_l", "leftlowerarm", "l_forearm"],
    "wristL":    ["wristl", "lefthand", "mixamorig:lefthand", "hand.l", "hand_l", "l_hand"],
    "shoulderR": ["shoulderr", "rightarm", "mixamorig:rightarm", "upper_arm.r", "upperarm_r", "rightupperarm", "arm.r", "r_upperarm"],
    "elbowR":    ["elbowr", "rightforearm", "mixamorig:rightforearm", "forearm.r", "lowerarm_r", "rightlowerarm", "r_forearm"],
    "wristR":    ["wristr", "righthand", "mixamorig:righthand", "hand.r", "hand_r", "r_hand"],
    "hipL":      ["hipl", "leftupleg", "mixamorig:leftupleg", "thigh.l", "thigh_l", "leftthigh", "l_thigh"],
    "kneeL":     ["kneel", "leftleg", "mixamorig:leftleg", "shin.l", "calf_l", "leftshin", "l_calf"],
    "ankleL":    ["anklel", "leftfoot", "mixamorig:leftfoot", "foot.l", "foot_l", "l_foot"],
    "hipR":      ["hipr", "rightupleg", "mixamorig:rightupleg", "thigh.r", "thigh_r", "rightthigh", "r_thigh"],
    "kneeR":     ["kneer", "rightleg", "mixamorig:rightleg", "shin.r", "calf_r", "rightshin", "r_calf"],
    "ankleR":    ["ankler", "rightfoot", "mixamorig:rightfoot", "foot.r", "foot_r", "r_foot"],
}

NBU_ANIMS_JSON = r'''${jsonPayload}'''


def three_euler_to_blender_char_matrix(rx, ry, rz):
    """
    Converte Euler XYZ do Three.js (+X esquerda, +Y cima, +Z frente)
    para Matriz 3x3 no espaco do personagem no Blender (+X esquerda, -Y frente, +Z cima).
    """
    # Ordem equivalente em Blender Character Space:
    # Three.js X -> Blender X | Three.js Y -> Blender Z | Three.js Z -> Blender -Y
    m_x = Matrix.Rotation(rx, 3, 'X')
    m_y = Matrix.Rotation(-rz, 3, 'Y')
    m_z = Matrix.Rotation(ry, 3, 'Z')
    return m_y @ m_z @ m_x


def char_matrix_to_pose_quat(arm_obj, pb, char_rot_mat):
    """
    Converte uma rotacao desejada no espaco do personagem (char_rot_mat)
    para a rotacao local exata do PoseBone, cancelando qualquer roll ou
    orientacao interna de rigs Mixamo, Rigify, Unreal ou NBU!
    Formula: M_local = R_rest^-1 @ R_char @ R_rest
    """
    rest_rot = pb.bone.matrix_local.to_3x3()
    local_mat = rest_rot.inverted() @ char_rot_mat @ rest_rot
    return local_mat.to_quaternion()


def compute_arm_drop_matrix(pb):
    """
    Mede o vetor de repouso real do braco na Armature (T-Pose, A-Pose ou ja abaixado)
    e retorna a matriz de rotacao no espaco do personagem que abaixa o braco exatamente
    para baixo (-Z), alinhando com a pose base do NBU!
    """
    if not AUTO_DETECT_ARM_POSE:
        return Matrix.Identity(3)
    v = (pb.bone.tail_local - pb.bone.head_local)
    if v.length < 1e-5:
        return Matrix.Identity(3)
    v.normalize()
    down = Vector((0.0, 0.0, -1.0))
    # Se o braco ja estiver apontando quase todo para baixo, nao precisa rotacionar
    if v.dot(down) > 0.96:
        return Matrix.Identity(3)
    return v.rotation_difference(down).to_matrix()


def find_existing_armature():
    for obj in bpy.context.selected_objects:
        if obj.type == 'ARMATURE':
            return obj
    for obj in bpy.context.scene.objects:
        if obj.type == 'ARMATURE':
            return obj
    return None


def get_target_meshes():
    sel = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    if sel:
        return sel
    return [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.visible_get()]


def compute_combined_bounds(meshes):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in meshes:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)
    return min_v, max_v


def create_nbu_tpose_armature(meshes):
    min_v, max_v = compute_combined_bounds(meshes)
    h = max(0.5, max_v.z - min_v.z)
    cx = (min_v.x + max_v.x) * 0.5
    cy = (min_v.y + max_v.y) * 0.5
    z0 = min_v.z
    span_x = max(h * 0.78, (max_v.x - min_v.x) * 0.92)
    half_arm = span_x * 0.5

    bpy.ops.object.select_all(action='DESELECT')
    arm_data = bpy.data.armatures.new("NBU_Armature_Data")
    arm_obj = bpy.data.objects.new("NBU_Armature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    arm_obj.location = (0.0, 0.0, 0.0)
    arm_obj.show_in_front = True

    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')

    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent_name=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name and parent_name in eb:
            b.parent = eb[parent_name]
            b.use_connect = connect
        return b

    # Coluna vertebral (hips -> abdomen -> chest -> neck -> head)
    add_bone("hips",    (cx, cy, z0 + h * 0.50), (cx, cy, z0 + h * 0.58))
    add_bone("abdomen", (cx, cy, z0 + h * 0.58), (cx, cy, z0 + h * 0.68), "hips", True)
    add_bone("chest",   (cx, cy, z0 + h * 0.68), (cx, cy, z0 + h * 0.82), "abdomen", True)
    add_bone("neck",    (cx, cy, z0 + h * 0.82), (cx, cy, z0 + h * 0.88), "chest", True)
    add_bone("head",    (cx, cy, z0 + h * 0.88), (cx, cy, z0 + h * 0.99), "neck", True)

    # Claviculas + Braco Esquerdo (+X em T-Pose) e Braco Direito (-X em T-Pose)
    # As claviculas garantem deformacao suave nos ombros sem rasgar a regata!
    sh_z = z0 + h * 0.785
    sh_x = min(h * 0.105, half_arm * 0.23)
    el_x = min(h * 0.27, half_arm * 0.58)
    wr_x = min(h * 0.42, half_arm * 0.88)
    hd_x = min(h * 0.49, half_arm * 0.98)

    add_bone("clavicleL", (cx + h * 0.025, cy, sh_z + h * 0.01), (cx + sh_x, cy, sh_z), "chest", False)
    add_bone("shoulderL", (cx + sh_x, cy, sh_z), (cx + el_x, cy, sh_z), "clavicleL", True)
    add_bone("elbowL",    (cx + el_x, cy, sh_z), (cx + wr_x, cy, sh_z), "shoulderL", True)
    add_bone("wristL",    (cx + wr_x, cy, sh_z), (cx + hd_x, cy, sh_z), "elbowL", True)

    add_bone("clavicleR", (cx - h * 0.025, cy, sh_z + h * 0.01), (cx - sh_x, cy, sh_z), "chest", False)
    add_bone("shoulderR", (cx - sh_x, cy, sh_z), (cx - el_x, cy, sh_z), "clavicleR", True)
    add_bone("elbowR",    (cx - el_x, cy, sh_z), (cx - wr_x, cy, sh_z), "shoulderR", True)
    add_bone("wristR",    (cx - wr_x, cy, sh_z), (cx - hd_x, cy, sh_z), "elbowR", True)

    # Pernas (esquerda +X, direita -X)
    hip_x = h * 0.095
    add_bone("hipL",   (cx + hip_x, cy, z0 + h * 0.49), (cx + hip_x, cy, z0 + h * 0.27), "hips", False)
    add_bone("kneeL",  (cx + hip_x, cy, z0 + h * 0.27), (cx + hip_x, cy, z0 + h * 0.06), "hipL", True)
    add_bone("ankleL", (cx + hip_x, cy, z0 + h * 0.06), (cx + hip_x, cy - h * 0.09, z0 + h * 0.02), "kneeL", True)

    add_bone("hipR",   (cx - hip_x, cy, z0 + h * 0.49), (cx - hip_x, cy, z0 + h * 0.27), "hips", False)
    add_bone("kneeR",  (cx - hip_x, cy, z0 + h * 0.27), (cx - hip_x, cy, z0 + h * 0.06), "hipR", True)
    add_bone("ankleR", (cx - hip_x, cy, z0 + h * 0.06), (cx - hip_x, cy - h * 0.09, z0 + h * 0.02), "kneeR", True)

    bpy.ops.object.mode_set(mode='OBJECT')

    # Soldar vertices duplicados de costuras UV do .glb antes do skinning (evita rachaduras no calcao e bracos!)
    for m in meshes:
        bpy.ops.object.select_all(action='DESELECT')
        m.select_set(True)
        bpy.context.view_layer.objects.active = m
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=0.0002)
        bpy.ops.object.mode_set(mode='OBJECT')

    # Vincular todas as malhas com Automatic Weights!
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    # Ativar Preserve Volume (Dual Quaternion) + suavizar pesos nos ombros/quadril para deformacao limpa!
    for m in meshes:
        for mod in m.modifiers:
            if mod.type == 'ARMATURE':
                mod.use_deform_preserve_volume = True
        bpy.ops.object.select_all(action='DESELECT')
        m.select_set(True)
        bpy.context.view_layer.objects.active = m
        try:
            bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=2)
        except Exception:
            pass

    print(f"[NBU] Armature nativa criada ({h:.2f}m) com claviculas + Preserve Volume em {len(meshes)} malha(s)!")
    return arm_obj, h


def map_pose_bones(arm_obj):
    by_lower = {pb.name.lower(): pb for pb in arm_obj.pose.bones}
    mapped = {}
    for nbu_key, aliases in BONE_ALIASES.items():
        for alias in aliases:
            if alias in by_lower:
                mapped[nbu_key] = by_lower[alias]
                break
        if nbu_key not in mapped:
            # Busca parcial flexivel (ex: DEF-upper_arm.L)
            for lname, pb in by_lower.items():
                if any(a in lname for a in aliases[:3]):
                    mapped[nbu_key] = pb
                    break
    return mapped


def bake_nbu_animations(arm_obj, model_height):
    anims = json.loads(NBU_ANIMS_JSON)
    bone_map = map_pose_bones(arm_obj)
    print(f"[NBU] Ossos mapeados ({len(bone_map)}/17): {list(bone_map.keys())}")

    if not arm_obj.animation_data:
        arm_obj.animation_data_create()

    # Limpar NLA tracks antigos com nomes do NBU
    for trk in list(arm_obj.animation_data.nla_tracks):
        if trk.name in anims:
            arm_obj.animation_data.nla_tracks.remove(trk)

    bpy.context.scene.render.fps = FPS
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')

    # Usar QUATERNION evita gimbal lock e garante exportacao .glb 100% fiel em Mixamo/Rigify/NBU!
    for pb in bone_map.values():
        pb.rotation_mode = 'QUATERNION'

    # Pre-calcula o ajuste exato de T-Pose/A-Pose de cada braco medindo o osso real da Armature
    arm_drop_mats = {}
    for arm_key in ("shoulderL", "shoulderR"):
        if arm_key in bone_map:
            arm_drop_mats[arm_key] = compute_arm_drop_matrix(bone_map[arm_key])

    scale_h = model_height / 1.88
    hips_rest_inv = bone_map["hips"].bone.matrix_local.to_3x3().inverted() if "hips" in bone_map else Matrix.Identity(3)

    created_count = 0
    for anim_id, info in anims.items():
        # Reutiliza ou cria Action com nome exato do catalogo NBU
        if anim_id in bpy.data.actions:
            bpy.data.actions.remove(bpy.data.actions[anim_id])
        action = bpy.data.actions.new(name=anim_id)
        action.use_fake_user = True
        arm_obj.animation_data.action = action

        frames = info["frames"]
        for fr in frames:
            fnum = fr["f"]
            # Raiz / Quadril: converte deslocamento no espaco do personagem (0, -hz, hy + ry) para o espaco local do osso hips!
            if "hips" in bone_map:
                hp = bone_map["hips"]
                char_disp = Vector((0.0, -fr["hz"] * scale_h, (fr["hy"] + fr["ry"]) * scale_h))
                hp.location = hips_rest_inv @ char_disp
                hp.keyframe_insert(data_path="location", frame=fnum)

            for key, rot in fr["b"].items():
                pb = bone_map.get(key)
                if not pb:
                    continue
                rx, ry, rz = rot[0], rot[1], rot[2]
                if key == "hips":
                    ry = ry + fr["rrot"]

                char_rot = three_euler_to_blender_char_matrix(rx, ry, rz)
                if key in arm_drop_mats:
                    # Primeiro abaixa o braco da T-Pose/A-Pose para baixo (-Z), depois aplica a pose do NBU!
                    char_rot = char_rot @ arm_drop_mats[key]

                pb.rotation_quaternion = char_matrix_to_pose_quat(arm_obj, pb, char_rot)
                pb.keyframe_insert(data_path="rotation_quaternion", frame=fnum)

        # Empilha a Action em uma NLA Track com o mesmo nome para o exportador glTF 2.0 (.glb)!
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = anim_id
        strip = track.strips.new(anim_id, 1, action)
        strip.action_frame_end = frames[-1]["f"]
        created_count += 1

    # Deixa a animacao 'idle' ativa para preview imediato no Blender
    if "idle" in bpy.data.actions:
        arm_obj.animation_data.action = bpy.data.actions["idle"]
    bpy.ops.object.mode_set(mode='OBJECT')
    print("===================================================================")
    print(f"[NBU] SUCESSO! {created_count} animacoes gravadas em Actions + NLA Tracks!")
    print("[NBU] Agora va em: Arquivo -> Exportar -> glTF 2.0 (.glb)")
    print("[NBU] Depois importe o .glb no Estudio 3D do NBU!")
    print("===================================================================")


def run_nbu_auto_animator():
    arm_obj = find_existing_armature()
    if arm_obj:
        print(f"[NBU] Armature existente detectada: {arm_obj.name}")
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.parent == arm_obj]
        if meshes:
            min_v, max_v = compute_combined_bounds(meshes)
            h = max(0.5, max_v.z - min_v.z)
        else:
            h = 1.88
    else:
        meshes = get_target_meshes()
        if not meshes:
            raise RuntimeError("[NBU] Nenhuma malha 3D encontrada na cena! Importe seu modelo em T-Pose primeiro.")
        arm_obj, h = create_nbu_tpose_armature(meshes)

    bake_nbu_animations(arm_obj, h)


run_nbu_auto_animator()
`;
}
