import {
  AmbientLight, Box3, CanvasTexture, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  OrthographicCamera, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const models = new Map();
const loader = new GLTFLoader();
let renderer;
let environment;

function getRenderer() {
  if (!renderer) {
    try {
      renderer = new WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true});
    } catch {
      throw new Error('此浏览器无法启动 WebGL，可使用摄影风样机或四点贴图。');
    }
    const generator = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    environment = generator.fromScene(room, .04);
    room.dispose();
    generator.dispose();
  }
  return renderer;
}

function makePrintTexture(image, color, width, height, zoom, vertical) {
  const canvas = document.createElement('canvas');
  const aspect = Math.max(.12, Math.min(8, width/height));
  canvas.width = Math.round(2048 * Math.min(1, aspect));
  canvas.height = Math.round(2048 / Math.max(1, aspect));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = zoom * Math.min(canvas.width/image.width, canvas.height/image.height);
  const w = scale * image.width, h = scale * image.height;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2+vertical*canvas.height,w,h);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function applyArtwork(mesh, image, settings, projection) {
  const geometry = mesh.geometry.clone();
  geometry.computeBoundingBox();
  const {min,max} = geometry.boundingBox;
  const size = geometry.boundingBox.getSize(new Vector3());
  const center = geometry.boundingBox.getCenter(new Vector3());
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const round = projection==='round', top = projection==='top', back = projection==='back';
  const width = round ? size.x * 1.9 : size.x;
  const height = top ? size.z : size.y;
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    let u=(x-min.x)/Math.max(size.x,1e-6);
    if(back) u=1-u;
    if(round) {
      const angle=Math.atan2((x-center.x)/size.x,(z-center.z)/size.z);
      u=.5+angle/3.8;
    }
    const v=top?(max.z-z)/Math.max(height,1e-6):(y-min.y)/Math.max(height,1e-6);
    uv.setXY(i,u,v);
  }
  uv.needsUpdate=true;
  const material=mesh.material.clone();
  material.color.set('#ffffff');
  material.map=makePrintTexture(image,settings.color,width,height,settings.zoom,settings.vertical);
  material.metalness=Math.min(material.metalness,.38);
  mesh.geometry=geometry;
  mesh.material=material;
  return ()=>{
    geometry.dispose();
    material.map.dispose();
    material.dispose();
  };
}

function contactShadow() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,5,64,64,64);
  gradient.addColorStop(0,'#14171368');
  gradient.addColorStop(1,'#14171300');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  const texture=new CanvasTexture(canvas);
  const shadow=new Mesh(new PlaneGeometry(2.2,1.55),new MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  return shadow;
}

export async function renderMockupModel(root, settings, image, pixels, valid) {
  const [id,,printPart,projection] = settings.row;
  if (!models.has(id)) {
    const pending=loader.loadAsync(root+'/models/'+id+'.glb').catch(()=>{
      models.delete(id);
      throw new Error('无法读取 3D 模型，请刷新后重试。');
    });
    models.set(id,pending);
  }
  const gltf=await models.get(id);
  if(!valid()) return null;
  const webgl=getRenderer();
  const model=gltf.scene.clone(true);
  const mesh=model.getObjectByName(printPart);
  if(!mesh?.isMesh) throw new Error('样机的印刷面缺失。');
  const disposeArtwork=applyArtwork(mesh,image,settings,projection);
  const bounds=new Box3().setFromObject(model), center=bounds.getCenter(new Vector3());
  const size=bounds.getSize(new Vector3()), scale=1/Math.max(size.x,size.y,size.z);
  const scene=new Scene();
  scene.environment=environment.texture;
  scene.environmentIntensity=.85;
  if(settings.background) scene.background=new Color(settings.background);
  const pivot=new Group();
  model.position.sub(center);
  pivot.scale.setScalar(scale);
  pivot.add(model);
  scene.add(pivot);
  const shadow=contactShadow();
  shadow.position.y=-size.y*scale/2-.014;
  scene.add(shadow);
  scene.add(new AmbientLight(0xffffff,.46));
  for(const [color,intensity,xyz] of [[0xffedda,2.6,[-3,5,4]],[0xdce9ff,1.25,[4,3,-3]]]) {
    const light=new DirectionalLight(color,intensity);
    light.position.set(...xyz);
    scene.add(light);
  }
  const angle=(settings.angle+(projection==='back'?168:17))*Math.PI/180;
  const camera=new OrthographicCamera(-.79,.79,.79,-.79,.01,20);
  camera.position.set(Math.sin(angle)*3,projection==='top'?2.65:1.08,Math.cos(angle)*3);
  camera.lookAt(0,0,0);
  try {
    webgl.setSize(pixels,pixels,false);
    webgl.render(scene,camera);
    const output=document.createElement('canvas');
    output.width=output.height=pixels;
    output.getContext('2d').drawImage(webgl.domElement,0,0);
    return output;
  } finally {
    disposeArtwork();
    shadow.geometry.dispose();
    shadow.material.map.dispose();
    shadow.material.dispose();
  }
}
