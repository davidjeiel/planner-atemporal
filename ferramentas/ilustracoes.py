"""Desenha as ilustrações e os ícones em relevo do planner, em 3D, com o Blender como biblioteca.

Uso: python ferramentas/ilustracoes.py PASTA [nome ...]     (pip install bpy pillow)
Cada peça é modelada aqui mesmo, com formas simples. Nada vem de bancos de imagens.
"""
import math
import os
import sys

import bpy
from mathutils import Vector
from PIL import Image

MARINHO, AZUL, CEU, MENTA, VERDE, PESSEGO, LARANJA, LILAS, ROXO, ROSA, BRANCO, AMARELO, CINZA = (
    '#26325f', '#3f7fd6', '#8fc3ee', '#79cdb6', '#1f8f8c', '#ffb48a', '#f08a4b', '#b7a3ee', '#6b55c4', '#ee7fa8', '#f3f5fc', '#ffcf66', '#aebbd2')
materiais = {}


def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(cor):
    if cor not in materiais:
        m = bpy.data.materials.new(cor)
        m.use_nodes = True
        p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        p.inputs['Base Color'].default_value = (*[linear(int(cor[i:i + 2], 16) / 255) for i in (1, 3, 5)], 1)
        p.inputs['Roughness'].default_value = 0.38
        p.inputs['Coat Weight'].default_value = 0.35
        p.inputs['Coat Roughness'].default_value = 0.25
        materiais[cor] = m
    return materiais[cor]


def pintar(o, cor):
    o.data.materials.append(material(cor))
    if o.type == 'MESH':
        for f in o.data.polygons:
            f.use_smooth = True
    return o


def caixa(x, z, larg, alt, cor, y=0.0, prof=0.4, raio=0.12, giro=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(0, giro, 0))
    o = bpy.context.object
    o.scale = (larg, prof, alt)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = min(raio, larg / 2.05, alt / 2.05, prof / 2.05), 8, 'NONE'
    return pintar(o, cor)


def bola(x, z, r, cor, y=0.0, escala=(1, 1, 1), giro=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(x, y, z), rotation=giro)
    bpy.context.object.scale = escala
    return pintar(bpy.context.object, cor)


def disco(x, z, r, cor, y=0.0, prof=0.3, raio=0.08, deitado=False, r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=r, radius2=r if r2 is None else r2, depth=prof, location=(x, y, z), rotation=(0 if deitado else math.pi / 2, 0, 0))
    o = bpy.context.object
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = min(raio, prof / 2.05), 8, 'ANGLE', 0.6
    return pintar(o, cor)


def anel(x, z, r, fio, cor, y=0.0, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=fio, major_segments=72, minor_segments=20, location=(x, y, z), rotation=rot)
    return pintar(bpy.context.object, cor)


def tubo(pontos, fio, cor, suave=False):
    c = bpy.data.curves.new('t', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = '3D', fio, 8, 16, True
    s = c.splines.new('NURBS' if suave else 'POLY')
    s.points.add(len(pontos) - 1)
    for p, (x, y, z) in zip(s.points, pontos):
        p.co = (x, y, z, 1)
    if suave:
        s.use_endpoint_u, s.order_u = True, 3
    o = bpy.data.objects.new('t', c)
    bpy.context.collection.objects.link(o)
    pintar(o, cor)
    for x, y, z in (pontos[0], pontos[-1]) if suave else pontos:
        bola(x, z, fio, cor, y)
    return o


def placa(pontos, cor, y=0.0, prof=0.3, raio=0.08):
    """Um contorno no plano da tela, com espessura e bordas redondas."""
    c = bpy.data.curves.new('p', 'CURVE')
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = '2D', 'BOTH', max(prof / 2 - raio, 0.01), raio, 8
    s = c.splines.new('POLY')
    s.points.add(len(pontos) - 1)
    for p, (x, z) in zip(s.points, pontos):
        p.co = (x, z, 0, 1)
    s.use_cyclic_u = True
    o = bpy.data.objects.new('p', c)
    o.rotation_euler, o.location = (math.pi / 2, 0, 0), (0, y, 0)
    bpy.context.collection.objects.link(o)
    return pintar(o, cor)


def folha(base, topo, larg, cor):
    """Uma folha: elipsoide achatado entre dois pontos."""
    a, b = Vector(base), Vector(topo)
    d = b - a
    m = (a + b) / 2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=m)
    o = bpy.context.object
    o.scale = (larg, 0.07, d.length / 2)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    return pintar(o, cor)


def coracao(k=1.0, x0=0.0, z0=0.0):
    ps = []
    for i in range(96):
        t = 2 * math.pi * i / 96
        # Sem as pontas, onde a borda redonda se cruzaria.
        if t < 0.42 or t > 2 * math.pi - 0.42 or abs(t - math.pi) < 0.3:
            continue
        ps.append((x0 + k * 16 * math.sin(t) ** 3 / 17, z0 + k * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2) / 17))
    return ps


def lapis(x, z, comp, giro, y=0.0, k=1.0):
    d = Vector((math.sin(giro), 0, math.cos(giro)))
    def ponto(t):
        return (x + d.x * t, y, z + d.z * t)
    for (a, b, r1, r2, cor) in ((0, .12, .02, .05, MARINHO), (.12, .34, .05, .13, PESSEGO), (.34, comp - .28, .13, .13, AMARELO), (comp - .28, comp - .18, .14, .14, CINZA), (comp - .18, comp, .13, .12, ROSA)):
        m = ponto((a + b) / 2)
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r1 * k, radius2=r2 * k, depth=b - a, location=m, rotation=(0, giro, 0))
        pintar(bpy.context.object, cor)


def calendario():
    caixa(0, -.05, 1.8, 1.7, BRANCO, prof=.42, raio=.2)
    caixa(0, .58, 1.82, .46, AZUL, y=-.02, prof=.46, raio=.18)
    for x in (-.45, .45):
        caixa(x, .86, .15, .42, MARINHO, y=-.1, prof=.16, raio=.07)
    for i, x in enumerate((-.52, 0, .52)):
        for j, z in enumerate((.08, -.42)):
            caixa(x, z, .32, .3, [CEU, VERDE, CEU, LILAS, CEU, PESSEGO][i + 3 * j], y=-.22, prof=.12, raio=.05)


def painel():
    for x, z, a, cor in ((-.47, .3, 1.1, AZUL), (.47, .56, .6, MENTA), (-.47, -.6, .56, PESSEGO), (.47, -.32, 1.1, ROXO)):
        caixa(x, z, .8, a, cor, prof=.45, raio=.18)


def busca():
    disco(-.2, .22, .6, CEU, prof=.14)
    anel(-.2, .22, .64, .14, AZUL)
    tubo([(.32, 0, -.3), (.8, 0, -.8)], .19, MARINHO)


def projetos():
    caixa(0, -.08, 1.45, 1.75, VERDE, prof=.3, raio=.2)
    caixa(0, -.14, 1.18, 1.4, BRANCO, y=-.14, prof=.14, raio=.1)
    caixa(0, .78, .66, .28, MARINHO, y=-.2, prof=.24, raio=.1)
    for z, cor in ((.25, MENTA), (-.18, MENTA), (-.61, CINZA)):
        bola(-.36, z, .12, cor, y=-.22, escala=(1, .6, 1))
        caixa(.14, z, .6, .13, CINZA, y=-.22, prof=.1, raio=.05)


def metas():
    for r, cor, y in ((.92, VERDE, 0), (.67, BRANCO, -.1), (.43, MENTA, -.2), (.2, BRANCO, -.3)):
        disco(0, 0, r, cor, y=y, prof=.3)
    tubo([(.02, -.5, 0), (.78, -.8, .72)], .055, LARANJA)
    bola(.8, .74, .16, LARANJA, y=-.82)


def certo(cor, k=1.0, x0=0.0, z0=0.0, y=0.0, fio=.17):
    tubo([(x0 - .5 * k, y, z0 - .02 * k), (x0 - .14 * k, y, z0 - .38 * k), (x0 + .52 * k, y, z0 + .4 * k)], fio, cor)


def habitos():
    disco(0, 0, .92, MENTA, prof=.42, raio=.18)
    certo(BRANCO, .95, y=-.3, fio=.13)


def saude():
    placa(coracao(.86), ROSA, prof=.62, raio=.24)
    tubo([(-.62, -.36, .1), (-.3, -.36, .1), (-.12, -.36, .42), (.1, -.36, -.28), (.27, -.36, .1), (.62, -.36, .1)], .06, BRANCO)


def financas():
    disco(.12, .52, .36, AMARELO, y=.02, prof=.14)
    disco(-.36, .46, .3, LARANJA, y=.08, prof=.14)
    caixa(0, -.2, 1.8, 1.25, PESSEGO, prof=.55, raio=.24)
    caixa(.62, -.2, .72, .44, LARANJA, y=-.24, prof=.24, raio=.12)
    bola(.5, -.2, .1, BRANCO, y=-.38)


def casa():
    caixa(0, -.35, 1.3, 1.1, BRANCO, prof=.7, raio=.12)
    caixa(.45, .5, .22, .5, CINZA, prof=.24, raio=.06)
    placa([(-.88, .08), (0, .82), (.88, .08)], LARANJA, prof=.9, raio=.13)
    caixa(-.05, -.55, .4, .7, VERDE, y=-.34, prof=.12, raio=.06)
    bola(.07, -.55, .04, AMARELO, y=-.42)


def reflexoes():
    caixa(0, .12, 1.8, 1.25, LILAS, prof=.45, raio=.22)
    placa([(-.55, -.4), (-.05, -.4), (-.5, -.86)], LILAS, prof=.4, raio=.08)
    for x in (-.45, 0, .45):
        bola(x, .12, .15, BRANCO, y=-.24)


def roda():
    disco(0, 0, .92, ROXO, prof=.36, raio=.12)
    disco(0, 0, .72, BRANCO, y=-.12, prof=.24)
    placa([(-.15, .15), (.15, -.15), (.45, .45)], ROSA, y=-.3, prof=.12, raio=.04)
    placa([(-.15, .15), (.15, -.15), (-.45, -.45)], CINZA, y=-.3, prof=.12, raio=.04)
    bola(0, 0, .12, MARINHO, y=-.36)


def autoconhecimento():
    bola(0, .25, .68, AMARELO)
    disco(0, -.42, .36, AMARELO, prof=.34, deitado=True, r2=.5, raio=.02)
    for z in (-.6, -.76):
        disco(0, z, .33, CINZA, prof=.15, deitado=True)
    bola(0, -.86, .2, MARINHO, escala=(1, 1, .5))
    placa(coracao(.24, 0, .24), LARANJA, y=-.66, prof=.14, raio=.05)


def memorias():
    caixa(.14, .14, 1.5, 1.4, ROSA, y=.2, prof=.2, raio=.14, giro=.18)
    caixa(-.06, -.06, 1.6, 1.45, BRANCO, prof=.22, raio=.14)
    caixa(-.06, .02, 1.3, 1.05, CEU, y=-.1, prof=.1, raio=.05)
    bola(.3, .28, .16, AMARELO, y=-.16, escala=(1, .5, 1))
    placa([(-.62, -.42), (-.25, .16), (.12, -.42)], ROXO, y=-.2, prof=.12, raio=.04)
    placa([(-.1, -.42), (.22, .0), (.5, -.42)], AZUL, y=-.26, prof=.12, raio=.04)


def biblioteca():
    for x, a, cor, g in ((-.6, 1.6, ROXO, 0), (-.18, 1.35, ROSA, 0), (.42, 1.5, VERDE, -.24)):
        caixa(x, -.85 + a / 2, .38, a, cor, prof=.8, raio=.09, giro=g)
        caixa(x + (math.sin(g) * .4), -.85 + a / 2 + .42, .24, .1, BRANCO, y=-.4, prof=.08, raio=.03, giro=g)


def notas():
    caixa(-.1, 0, 1.4, 1.75, ROSA, prof=.36, raio=.18)
    caixa(-.02, 0, 1.12, 1.5, BRANCO, y=-.13, prof=.18, raio=.1)
    for z, l in ((.4, .7), (.12, .7), (-.16, .4)):
        caixa(-.02 - (.7 - l) / 2, z, l, .09, CINZA, y=-.23, prof=.06, raio=.02)
    for z in (-.5, 0, .5):
        anel(-.78, z, .13, .045, MARINHO, y=-.06, rot=(0, 0, 0))
    lapis(.12, -.62, 1.5, .55, y=-.42)


def configuracoes():
    ps = []
    for i in range(8):
        for d, r in ((-.27, .68), (-.17, .92), (.17, .92), (.27, .68)):
            a = 2 * math.pi * (i + d) / 8
            ps.append((r * math.sin(a), r * math.cos(a)))
    placa(ps, CINZA, prof=.45, raio=.08)
    disco(0, 0, .42, AZUL, y=-.16, prof=.24)
    disco(0, 0, .2, BRANCO, y=-.26, prof=.16)


def relogio():
    disco(0, 0, .92, AZUL, prof=.42, raio=.16)
    disco(0, 0, .7, BRANCO, y=-.16, prof=.2)
    tubo([(0, -.34, 0), (0, -.34, .42)], .065, MARINHO)
    tubo([(0, -.34, 0), (.3, -.34, -.14)], .065, LARANJA)


def recibo():
    ps = [(-.62, .88), (.62, .88), (.62, -.7)] + [(.62 - .1033 * i * 2 + .1033, -.88) if j == 0 else (.62 - .1033 * i * 2, -.7) for i in range(1, 7) for j in (0, 1)]
    placa(ps, BRANCO, prof=.24, raio=.05)
    for z, l, cor in ((.55, .8, LARANJA), (.24, .8, CINZA), (-.02, .8, CINZA), (-.36, .4, VERDE)):
        caixa(-(.8 - l) / 2, z, l, .13, cor, y=-.15, prof=.08, raio=.03)


def planta(x, y, k=1.0):
    def f(ax, ay, az, bx, by, bz, l, cor):
        folha((x + ax * k, y + ay * k, az * k), (x + bx * k, y + by * k, bz * k), l * k, cor)
    disco(x, .5 * k, .5 * k, '#5b6cb0', y=y, prof=.95 * k, deitado=True, r2=.62 * k, raio=.08)
    disco(x, .96 * k, .66 * k, '#7083c6', y=y, prof=.2 * k, deitado=True)
    f(0, 0, .95, 0, .1, 2.6, .27, '#3f9f86')
    for s in (-1, 1):
        f(.08 * s, 0, .95, .72 * s, .1, 2.2, .24, '#56b598')
        f(.1 * s, -.1, .95, .98 * s, -.1, 1.6, .2, '#3f9f86')
        f(.05 * s, -.2, .95, .42 * s, -.35, 1.75, .19, '#79cdb6')


def cena_planta():
    """Planta, livros e caneca: o canto direito da saudação."""
    planta(.75, .3, 1.05)
    for i, (l, cor) in enumerate(((1.7, ROXO), (1.5, PESSEGO), (1.6, VERDE))):
        caixa(-1.15 + .06 * (i % 2), .16 + .3 * i, l, .28, cor, prof=1.1, raio=.08)
        caixa(-1.15 + .06 * (i % 2) + .06, .16 + .3 * i, l - .02, .17, BRANCO, y=-.03, prof=1.1, raio=.03)
    disco(-1.15, 1.22, .3, BRANCO, y=-.05, prof=.56, deitado=True, r2=.36, raio=.05)
    disco(-1.15, 1.5, .28, '#7a4a35', y=-.05, prof=.03, deitado=True, raio=.01)
    anel(-1.52, 1.24, .15, .055, BRANCO, y=-.05)


def mascote():
    """Um planner sorridente, sentado, com um lápis na mão."""
    caixa(0, 1.35, 2.1, 2.3, VERDE, prof=.62, raio=.3)
    caixa(.02, 1.32, 1.86, 2.06, BRANCO, y=-.14, prof=.5, raio=.24)
    caixa(.02, 2.12, 1.88, .5, MENTA, y=-.16, prof=.52, raio=.22)
    for x in (-.55, 0, .55):
        tubo([(x, -.44, 2.2), (x, -.5, 2.5), (x, 0, 2.72), (x, .34, 2.45)], .065, CINZA, suave=True)
    for s in (-1, 1):
        tubo([(.02 + s * .43 + .17 * math.cos(a), -.42, 1.42 + .13 * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]], .045, MARINHO)
        bola(.02 + s * .66, 1.14, .15, ROSA, y=-.38, escala=(1, .25, .7))
        tubo([(s * .42, -.1, .25), (s * .5, -.75, .2)], .17, MARINHO)
        bola(s * .5, .24, .24, BRANCO, y=-.95, escala=(.9, 1.1, .9))
    tubo([(.02 + .2 * math.cos(a), -.42, 1.16 + .16 * math.sin(a)) for a in [math.pi + math.pi * i / 10 for i in range(11)]], .045, MARINHO)
    tubo([(-1.0, -.05, 1.25), (-1.4, -.2, 1.1), (-1.35, -.45, 1.55)], .12, VERDE, suave=True)
    bola(-1.35, 1.62, .2, MENTA, y=-.5)
    lapis(-1.35, 1.0, 1.75, .12, y=-.66, k=1.25)
    tubo([(1.0, -.05, 1.25), (1.4, -.2, .95), (1.12, -.5, .8)], .12, VERDE, suave=True)
    bola(1.08, .78, .2, MENTA, y=-.56)


ICONES = {'painel': painel, 'agenda': calendario, 'busca': busca, 'projetos': projetos, 'metas': metas, 'habitos': habitos, 'saude': saude, 'financas': financas, 'casa': casa, 'reflexoes': reflexoes, 'roda': roda,
          'autoconhecimento': autoconhecimento, 'memorias': memorias, 'biblioteca': biblioteca, 'notas': notas, 'configuracoes': configuracoes, 'relogio': relogio, 'recibo': recibo}
CENAS = {'mascote': (mascote, 1.35, 3.6, 480), 'planta': (cena_planta, 1.38, 4.5, 480)}


def desenhar(nome, pasta):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materiais.clear()
    c = bpy.context.scene
    c.render.engine, c.cycles.samples, c.cycles.use_denoising = 'CYCLES', 48, True
    c.render.film_transparent = True
    c.view_settings.view_transform = 'Standard'
    c.render.image_settings.file_format, c.render.image_settings.color_mode = 'PNG', 'RGBA'
    mundo = bpy.data.worlds.new('m')
    mundo.use_nodes = True
    fundo = next(n for n in mundo.node_tree.nodes if n.type == 'BACKGROUND')
    fundo.inputs[0].default_value, fundo.inputs[1].default_value = (.8, .86, 1, 1), .55
    c.world = mundo
    if nome in ICONES:
        ICONES[nome]()
        centro, larg, tam, saida = Vector((0, 0, 0)), 2.42, 288, 144
        direcao = Vector((-.42, -1, .38))
    else:
        f, z, larg, saida = CENAS[nome]
        f()
        centro, tam, direcao = Vector((0, 0, z)), saida * 2, Vector((.12, -1, .16))
    for energia, tam_luz, pos in ((420, 4, (-3.5, -5, 6)), (130, 5, (5, -4, 1.5)), (260, 3, (2, 5, 5))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size = energia, tam_luz
        o = bpy.data.objects.new('l', l)
        o.location = centro + Vector(pos)
        o.rotation_euler = (centro - o.location).to_track_quat('-Z', 'Y').to_euler()
        c.collection.objects.link(o)
    cam = bpy.data.cameras.new('c')
    cam.type, cam.ortho_scale = 'ORTHO', larg
    o = bpy.data.objects.new('c', cam)
    o.location = centro + direcao.normalized() * 12
    o.rotation_euler = (-direcao).to_track_quat('-Z', 'Y').to_euler()
    c.collection.objects.link(o)
    c.camera = o
    c.render.resolution_x = c.render.resolution_y = tam
    bruto = os.path.join(pasta, f'{nome}.png')
    c.render.filepath = bruto
    bpy.ops.render.render(write_still=True)
    im = Image.open(bruto).convert('RGBA')
    if nome not in ICONES:
        im = im.crop(im.getbbox())
    im = im.resize((round(im.width / 2), round(im.height / 2)), Image.LANCZOS)
    im.save(os.path.join(pasta, f'{nome}.webp'), quality=86, method=6)
    os.remove(bruto)


if __name__ == '__main__':
    pasta, *nomes = sys.argv[1:]
    os.makedirs(pasta, exist_ok=True)
    for n in nomes or [*ICONES, *CENAS]:
        desenhar(n, os.path.abspath(pasta))
