"""Read-only export contract and deterministic runtime behavior; Grid proof is separate."""
import ast
from copy import deepcopy
from dataclasses import replace
import hashlib
import json
import os
from unittest import TestCase
from unittest.mock import patch

from test_dag_server import backend,request
from triage.standalone import action,export_python,export_spec
from triage.standalone_demo import demo_dag
from triage.standalone_runtime import ReplayFailure,run,validate_spec

HOME='http://fixture.example/home'
DETAILS='http://fixture.example/details'
URLS=[HOME,DETAILS]
REV='a'*64

class ExportTests(TestCase):
 def test_portable_source_and_dependency_order_are_complete_without_task_source(self):
  dag=demo_dag(*URLS);source=export_python(dag,REV,URLS)
  tree=ast.parse(source)
  imports=[node.module for node in ast.walk(tree) if isinstance(node,ast.ImportFrom)]
  self.assertFalse(any(name and name.startswith('triage') for name in imports))
  spec=export_spec(dag,REV,URLS)
  self.assertEqual([t['id'] for t in spec['tasks']],['task-open','task-details'])
  self.assertEqual(spec['tasks'][1]['depends_on'],['task-open'])
  self.assertEqual([s['op'] for t in spec['tasks'] for s in t['steps']],['navigate','click','click','wait_visible','assert_text'])
  self.assertTrue(all(s['wait']=={'kind':'ready_region','timeout':10} for t in spec['tasks'] for s in t['steps']))

 def test_missing_unknown_and_unresolved_action_data_is_rejected_not_omitted(self):
  for mutate in (lambda s:s.pop('id'),lambda s:s.pop('wait'),lambda s:s.update(op='press_key'),lambda s:s.update(frame='guessed'),lambda s:s.update(href=None),lambda s:s.update(id='password')):
   dag=deepcopy(demo_dag(*URLS));mutate(dag.tasks[1].params['replay']['steps'][1])
   with self.subTest(mutate=mutate),self.assertRaises(ReplayFailure):export_python(dag,REV,URLS)
  for steps in ([],[action('click',HOME,DETAILS,id='open-details',tag='a',href=DETAILS)]):
   dag=deepcopy(demo_dag(*URLS));dag.tasks[1].params['replay']['steps']=steps
   with self.assertRaises(ReplayFailure):export_python(dag,REV,URLS)

 def test_no_prompt_source_control_flow_or_unapproved_url_is_assumed_executable(self):
  for params in ({'prompt':'Click the button'}, {'replay':{'version':'sre-replay-task/v1','synthetic':False,'steps':[]}}):
   dag=demo_dag(*URLS);tasks=list(dag.tasks);tasks[1]=replace(tasks[1],params=params)
   with self.assertRaises(ReplayFailure):export_python(replace(dag,tasks=tuple(tasks)),REV,URLS)
  dag=demo_dag(*URLS);tasks=list(dag.tasks);tasks[1]=replace(tasks[1],action='parallel')
  with self.assertRaises((ValueError,ReplayFailure)):export_python(replace(dag,tasks=tuple(tasks)),REV,URLS)
  with self.assertRaises(ReplayFailure):export_python(demo_dag(*URLS),REV,[HOME])

 def test_runtime_schema_rejects_order_discontinuities_and_missing_final_assertion(self):
  spec=export_spec(demo_dag(*URLS),REV,URLS)
  mutations=[lambda s:s['tasks'][1].update(depends_on=[]),lambda s:s['tasks'][0]['steps'].reverse(),lambda s:s['tasks'][1]['steps'].pop(),lambda s:s['tasks'][1]['steps'][0].update(pre_url=HOME)]
  for mutate in mutations:
   bad=deepcopy(spec);mutate(bad)
   # Removing only the final assertion leaves wait_visible last, which is rejected.
   with self.subTest(mutate=mutate),self.assertRaises(ReplayFailure):validate_spec(bad)

 def test_export_api_works_with_executor_disabled_and_changes_no_canonical_bytes(self):
  with patch.dict(os.environ,{'SRE_BROWSER_URLS':json.dumps(URLS),'SRE_LOCAL_REPLAY_ENABLED':'0'}),backend(demo_dag(*URLS)) as (port,path,_):
   original=path.read_bytes();revision=hashlib.sha256(original).hexdigest()
   status,value=request(port,headers={'If-Match':revision},path='/api/dag/export')
   self.assertEqual(status,200);self.assertEqual(value['revision'],revision);self.assertEqual(value['filename'],'workflow_dag.py')
   self.assertIn('def run(',value['source']);self.assertEqual(path.read_bytes(),original)
   for headers in ({},{'If-Match':'stale'},{'If-Match':revision,'Origin':'http://untrusted.example'},{'If-Match':revision,'Host':'untrusted.example'}):
    self.assertNotEqual(request(port,headers=headers,path='/api/dag/export')[0],200)
   self.assertEqual(path.read_bytes(),original)

 def test_export_api_rejects_unresolved_saved_source_with_actionable_failure(self):
  with backend() as (port,path,_):
   original=path.read_bytes();revision=hashlib.sha256(original).hexdigest()
   status,value=request(port,headers={'If-Match':revision},path='/api/dag/export')
   self.assertEqual(status,422);self.assertIn('Standalone export rejected',value['error']);self.assertNotIn('source',value);self.assertEqual(path.read_bytes(),original)

class Element:
 def __init__(self,driver,ident,tag='button',href=None):self.driver=driver;self.ident=ident;self.tag_name=tag;self.href=href;self.value=''
 def is_displayed(self):return self.ident!='status' or self.driver.complete
 def is_enabled(self):return True
 def get_attribute(self,key):return {'data-sre-safe':'true','aria-disabled':'false','href':self.href,'type':'button'}.get(key)
 def click(self):
  self.driver.actions.append(('click',self.ident))
  if self.ident=='open-details':self.driver.current_url=DETAILS
  else:self.driver.complete=True
 def clear(self):self.value=''
 def send_keys(self,value):self.value=value;self.driver.actions.append(('input',value))
 def get_property(self,key):return self.value
 @property
 def text(self):return 'Synthetic replay complete' if self.driver.complete else ''

class Driver:
 capabilities={'browserName':'MicrosoftEdge'}
 window_handles=['owned'];session_id='unit-owned'
 def __init__(self,missing=False):self.current_url='about:blank';self.complete=False;self.actions=[];self.closed=False;self.missing=missing
 def execute_script(self,script,*args):return 'complete' if script=='return document.readyState' else True
 def execute_cdp_cmd(self,*args):return {'arguments':['edge','--headless=new']}
 def implicitly_wait(self,*args):pass
 def set_page_load_timeout(self,*args):pass
 def set_script_timeout(self,*args):pass
 def get(self,url):self.current_url=url;self.actions.append(('navigate',url))
 def find_elements(self,by,selector):
  if selector=='[data-sre-observe]':return [Element(self,'root','div')]
  ident=selector.split('"')[1]
  if self.missing and ident=='show-result':return []
  if ident=='open-details':return [Element(self,ident,'a',DETAILS)] if self.current_url==HOME else []
  if ident in ('show-result','status','sample'):return [Element(self,ident)]
  return []
 def quit(self):self.closed=True

class RuntimeTests(TestCase):
 def execute(self,spec,driver,isolation='container'):
  clock=[0]
  def tick():clock[0]+=.03;return clock[0]
  with patch('triage.standalone_runtime.time.monotonic',side_effect=tick),patch('triage.standalone_runtime.time.sleep'),patch('triage.standalone_runtime.threading.Timer'):
   run(spec,'http://grid.example:4444',driver_factory=lambda *args:driver,isolation=isolation)

 def test_actual_runtime_uses_named_environment_input_and_exact_action_order(self):
  dag=deepcopy(demo_dag(*URLS));dag.tasks[1].params['replay']['steps'].insert(1,action('input',HOME,HOME,id='sample',env='SRE_REPLAY_INPUT_SAMPLE'))
  source=export_python(dag,REV,URLS);self.assertNotIn('Sample 42',source)
  driver=Driver()
  with patch.dict(os.environ,{'SRE_REPLAY_INPUT_SAMPLE':'Sample 42'}):self.execute(export_spec(dag,REV,URLS),driver)
  self.assertEqual(driver.actions,[('navigate',HOME),('input','Sample 42'),('click','open-details'),('click','show-result')]);self.assertTrue(driver.closed)

 def test_missing_input_and_missing_element_fail_visibly_and_quit_owned_session(self):
  dag=deepcopy(demo_dag(*URLS));dag.tasks[1].params['replay']['steps'].insert(1,action('input',HOME,HOME,id='sample',env='SRE_REPLAY_INPUT_SAMPLE'))
  driver=Driver()
  with patch.dict(os.environ,{},clear=True),self.assertRaisesRegex(ReplayFailure,'missing or invalid synthetic runtime input'):self.execute(export_spec(dag,REV,URLS),driver)
  self.assertTrue(driver.closed);self.assertFalse(driver.complete)
  driver=Driver(missing=True)
  with self.assertRaisesRegex(ReplayFailure,'task-details/step-1: explicit wait or visible assertion timed out'):self.execute(export_spec(demo_dag(*URLS),REV,URLS),driver)
  self.assertTrue(driver.closed);self.assertFalse(driver.complete)
 def test_runtime_rejects_private_boundary_changed_identity_frames_windows_and_sandbox(self):
  for scenario,reason in [('private','private/form boundary'),('identity','control identity changed'),('frame','frame context unsupported'),('windows','window context unsupported'),('sandbox','browser sandbox disabled')]:
   driver=Driver();script=driver.execute_script
   if scenario=='private':driver.execute_script=lambda code,*args:False if 'const r=arguments[0]' in code else script(code,*args)
   if scenario=='identity':
    original=driver.find_elements
    def changed(by,selector):
     values=original(by,selector)
     for value in values:
      if value.ident=='open-details':value.href=HOME
     return values
    driver.find_elements=changed
   if scenario=='frame':driver.execute_script=lambda code,*args:False if code=='return window.top === window.self' else script(code,*args)
   if scenario=='windows':driver.window_handles=['owned','unexpected']
   if scenario=='sandbox':driver.execute_cdp_cmd=lambda *args:{'arguments':['edge','--no-sandbox']}
   with self.subTest(scenario=scenario),self.assertRaisesRegex(ReplayFailure,reason):self.execute(export_spec(demo_dag(*URLS),REV,URLS),driver,isolation='browser')
   self.assertTrue(driver.closed);self.assertFalse(driver.complete)
