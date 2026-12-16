# public/ 의 파일을 합쳐 서버 없이 더블클릭으로 여는 chatroom.html 을 만듭니다 (로그인 기능 없음).
import os
d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'public')
h=open(os.path.join(d,'index.html'),encoding='utf-8').read()
c=open(os.path.join(d,'style.css'),encoding='utf-8').read()
j=open(os.path.join(d,'app.js'),encoding='utf-8').read()
h=h.replace('<script src="app.js"></script>','<script>window.STATIC_SITE=true</script>\n<script src="app.js"></script>')
# 코드 속 '</script' 글자가 HTML 안에서 스크립트를 끝내 버리지 않도록 이스케이프
j=j.replace('</script','<\\/script').replace('<!--','<\\!--')
h=h.replace('<link rel="stylesheet" href="style.css">','<style>\n'+c+'\n</style>').replace('<script src="app.js"></script>','<script>\n'+j+'\n</script>')
out=os.path.join(os.path.dirname(d),'chatroom.html'); open(out,'w',encoding='utf-8').write(h); print('built',out)
# 웹사이트용 (GitHub Pages: docs/ 폴더)
os.makedirs(os.path.join(os.path.dirname(d),'docs'),exist_ok=True)
w=os.path.join(os.path.dirname(d),'docs','index.html'); open(w,'w',encoding='utf-8').write(h); print('built',w)
