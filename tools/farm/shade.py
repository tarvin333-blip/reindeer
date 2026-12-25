# shade.webp: left = shadows of clouds, right = shade of leaves; both tile, edges cut into blades like the ground
exec(open('ground.py').read().split("def ground(n):")[0])
rng=np.random.default_rng(5)
f=noise(rng,44,wrap=True)*.95+noise(rng,14,wrap=True)*.3+noise(rng,4,wrap=True)*.1; f=blades(rng,f,0,7); a=f>.62
g=noise(rng,30,wrap=True)*.7+noise(rng,5,wrap=True)*.62; g=blades(rng,g,0,4); h=noise(rng,2.6,wrap=True); y,x=np.mgrid[0:H,0:W]; e=np.minimum(np.minimum(x-26,W-26-x),(y-52)*1.1); g2=g*.8+1.15-np.clip(e,0,999)/34; b=(g2>.42)&(h<1.1)
o=np.zeros((H,W*2,4),'u1'); o[:,:W,3]=a*255; o[:,W:,3]=b*255; print(a.mean(),b.mean())
Image.fromarray(o).save(F+'shade.webp',lossless=True); Image.fromarray(o).convert('RGBA').split()[3].save('A.png')
