import re,json,time,urllib.request as U,pathlib as P
UA={'User-Agent':'Mozilla/5.0 (LLT archive import)'}
def get(u,n=3):
    for i in range(n):
        try:return U.urlopen(U.Request(u,headers=UA),timeout=60).read()
        except Exception as e:
            err=e;time.sleep(3*(i+1))
    print('FAILED',u,err);return None
sm=get('https://www.looseleaftransmissions.com/blog-posts-sitemap.xml').decode()
posts=sorted(set(re.findall(r'https://www\.looseleaftransmissions\.com/post/living-classical-with-tyler-kline-for-[a-z0-9-]+',sm)))
print(len(posts),'posts');P.Path('html').mkdir(exist_ok=True);P.Path('img').mkdir(exist_ok=True);out=[]
for u in posts:
    b=get(u)
    if not b:continue
    t=b.decode('utf8','replace');s=u.rsplit('-for-',1)[1]
    a=t.find('<article');z=t.find('</article>',a);art=t[a:z] if a>=0 else t
    P.Path(f'html/{s}.html').write_text(art)
    ids=[i.replace('%7E','~') for i in dict.fromkeys(re.findall(r'media/(181f1e_[0-9a-f]+(?:~|%7E)mv2\.(?:png|jpe?g|webp))',art))]
    out.append(dict(slug=s,url=u,ids=ids));time.sleep(.5)
    for i in ids:
        f=P.Path('img/'+i.split('~')[0]+'.jpg')
        if not f.exists():
            d=get(f'https://static.wixstatic.com/media/{i}/v1/fill/w_1600,h_840,al_c,q_88/a.jpg') if 0 else get(f'https://static.wixstatic.com/media/{i}/v1/fit/w_1600,h_1600,q_88/a.jpg')
            if d:f.write_bytes(d)
json.dump(out,open('posts.json','w'),indent=1)
print(sorted(len(o['ids']) for o in out),len(list(P.Path('img').iterdir())),'images')
