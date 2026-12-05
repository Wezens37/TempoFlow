"""Train and export an auditable traffic-count model. No synthetic labels.
The first two observed bins of a session are calibration inputs, never targets.
Entire sites are held out; this is historical count reconstruction, not live ETA.
"""
import csv,json,math
from pathlib import Path
import numpy as np
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.metrics import mean_absolute_error,mean_squared_error,r2_score
P=Path(__file__).parent
# Source: actual 15-minute motorized vehicle totals, not hourly rolling counts.
# Cupertino city Mary Avenue LTA, PDF pp. 22–23 (Oct 7 2025).
# Regional CEQAnet 2019 study, count-summary tables (see data/SOURCES.md).
series=[
 ('mary','Cupertino · Stevens Creek / Mary','AM','2025-10-07',420,[218,234,296,350,523,604,498,558,430,548,533,509]),
 ('mary','Cupertino · Stevens Creek / Mary','PM','2025-10-07',960,[739,590,659,678,710,726,667,717,618,755,577,399]),
 ('i880','San Jose · Stevens Creek / I-880 SB','AM','2019 study',420,[787,866,968,1017,1019,1073,1015,1029]),
 ('i880','San Jose · Stevens Creek / I-880 SB','PM','2019 study',960,[1071,1074,1071,1111,1076,1118,1163,1150]),
 ('winchester','San Jose · Winchester / Tisch','AM','2019 study',420,[615,724,796,863,840,808,807,922]),
 ('winchester','San Jose · Winchester / Tisch','PM','2019 study',960,[647,674,690,773,815,759,809,719]),
 ('moorpark','San Jose · Moorpark / I-280 SB','AM','2019 study',420,[362,417,491,638,608,628,519,572]),
 ('moorpark','San Jose · Moorpark / I-280 SB','PM','2019 study',960,[448,447,484,500,536,536,558,542])]
def feat(i,phase,a,b):return [i, int(phase=='PM'), math.log1p((a+b)/2), (b-a)/max(1,(a+b)/2)]
rows=[];X=[];y=[];groups=[];scale=[];meta=[]
for site,name,phase,date,start,counts in series:
 a,b=counts[:2]; m=(a+b)/2
 for i,n in enumerate(counts):
  rows.append([site,name,phase,date,start+15*i,n,'calibration' if i<2 else ('test' if site=='mary' else 'train')])
  if i>=2:
   X.append(feat(i,phase,a,b));y.append(n/m);groups.append(site);scale.append(m);meta.append((site,phase,i,n))
X=np.array(X);y=np.array(y);groups=np.array(groups);scale=np.array(scale);train=groups!='mary';test=~train
with (P/'data/observations.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['site','name','session','study_date','minute_of_day','vehicles_per_15min','role']);w.writerows(rows)
models=[('Ridge α=1',Ridge(alpha=1)),('Ridge α=10',Ridge(alpha=10)),('Random forest d=2',RandomForestRegressor(n_estimators=80,max_depth=2,min_samples_leaf=3,random_state=42,n_jobs=1)),('Random forest d=4',RandomForestRegressor(n_estimators=80,max_depth=4,min_samples_leaf=3,random_state=42,n_jobs=1)),('Gradient boost d=1',GradientBoostingRegressor(n_estimators=60,max_depth=1,learning_rate=.05,random_state=42)),('Gradient boost d=2',GradientBoostingRegressor(n_estimators=60,max_depth=2,learning_rate=.05,random_state=42))]
from sklearn.base import clone
cv=LeaveOneGroupOut(); scores=[]
for name,model in models:
 errors=[]
 for tr,va in cv.split(X[train],y[train],groups[train]):
  xx,yy,ss=X[train],y[train],scale[train]; fit=clone(model).fit(xx[tr],yy[tr]);errors.extend(abs(fit.predict(xx[va])*ss[va]-yy[va]*ss[va]))
 scores.append({'name':name,'cvMAE':float(np.mean(errors))})
best=min(range(len(scores)),key=lambda i:scores[i]['cvMAE']); name,model=models[best];model.fit(X[train],y[train]);pred=np.maximum(0,model.predict(X[test])*scale[test]);actual=y[test]*scale[test];baseline=scale[test];
# Extrapolation outside 2-hour regional sessions is explicitly excluded from primary metric.
primary=X[test,0]<8
# local observations beyond 8 bins not evaluated as supported forecasts; shown as observed only.
def metrics(p,a):return {'mae':float(mean_absolute_error(a,p)),'rmse':float(mean_squared_error(a,p)**.5),'r2':float(r2_score(a,p)),'within20':float(np.mean(abs(p-a)<=.2*a)),'n':len(a)}
def tree(t):return {'left':t.children_left.tolist(),'right':t.children_right.tolist(),'feature':t.feature.tolist(),'threshold':t.threshold.tolist(),'value':t.value.reshape(-1).tolist()}
if isinstance(model,Ridge): export={'type':'linear','coef':model.coef_.tolist(),'intercept':float(model.intercept_)}
elif isinstance(model,RandomForestRegressor):export={'type':'forest','trees':[tree(t.tree_) for t in model.estimators_]}
else:export={'type':'boost','base':float(model.init_.constant_.ravel()[0]),'rate':model.learning_rate,'trees':[tree(t.tree_) for t in model.estimators_.ravel()]}
result={'model':name,'comparison':scores,'metrics':metrics(pred[primary],actual[primary]),'baseline':metrics(baseline[primary],actual[primary]),'extraWindow':metrics(pred[~primary],actual[~primary]),'observations':len(rows),'trainingTargets':int(train.sum()),'testTargets':int(primary.sum()),'calibrationCount':16,'export':export,'series':[{'id':site,'name':n,'phase':ph,'date':d,'start':s,'counts':c} for site,n,ph,d,s,c in series], 'testRows':[{'phase':m[1],'index':m[2],'actual':m[3],'predicted':float(p)} for m,p in zip([m for m in meta if m[0]=='mary'],pred)], 'source':'Cupertino Mary Avenue LTA 2025; regional CEQAnet 2019 traffic count tables.'}
(P/'data/model.json').write_text(json.dumps(result,indent=2));(P/'model-data.js').write_text('window.TEMPO_DATA = '+json.dumps(result,separators=(',',':'))+';\n');print(json.dumps({k:v for k,v in result.items() if k not in ['export','series','testRows']},indent=2))
