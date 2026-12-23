"""讀取 JS 物件字面值（只當資料解析，不執行）"""
import re
TOK=re.compile(r"""\s+|//[^\n]*|/\*.*?\*/|(?P<s>'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|(?P<n>-?\d+(?:\.\d+)?)|(?P<i>[A-Za-z_$][\w$]*)|(?P<p>[\[\]{}:,+])""",re.S)
ESC={'n':'\n','t':'\t','r':'\r'}
def toks(t,p):
    while p<len(t):
        m=TOK.match(t,p)
        if not m: return
        p=m.end()
        if m.lastgroup:
            v=m.group()
            if m.lastgroup=='s': v=re.sub(r'\\(u[0-9a-fA-F]{4}|.)',lambda k:chr(int(k[1][1:],16)) if len(k[1])>1 else ESC.get(k[1],k[1]),v[1:-1],flags=re.S)
            yield m.lastgroup,v
def load(t,marker):
    g=toks(t,t.index(marker)+len(marker)); buf=[next(g)]
    def pk(): return buf[0]
    def nx():
        v=buf[0]; buf[0]=next(g,(None,None)); return v
    def val():
        k,v=nx()
        if k=='s':
            while pk()==('p','+'): nx(); v+=val()
            return v
        if k=='n': return float(v) if '.' in v else int(v)
        if k=='i': return {'true':True,'false':False,'null':None,'undefined':None}.get(v,'$'+v)
        if v=='[':
            r=[]
            while pk()!=('p',']'):
                if pk()==('p',','): nx(); continue
                r.append(val())
            nx(); return r
        if v=='{':
            r={}
            while pk()!=('p','}'):
                if pk()==('p',','): nx(); continue
                key=nx()[1]; assert nx()==('p',':'),key; r[key]=val()
            nx(); return r
        raise ValueError((k,v))
    return val()
