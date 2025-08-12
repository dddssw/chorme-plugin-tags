/*
压缩
分块存储：不能按照序号存储然后拼接起来，因为他们的顺序会变，按照id存储，然后维护一个id与index的映射，之后顺序的修改都在映射里处理
超额降级: 按照内容动态选择存储到云端还是本地
无法拖拽：for循环中按照index填充数组，但是其中有异步任务，会导致key为空
*/
<script setup>
import { ref, onMounted, computed, nextTick } from 'vue';
import LZString from "lz-string";
import Editor from '@toast-ui/editor';
import Sortable from 'sortablejs';
import { ElColorPicker,ElMessage } from 'element-plus';
import { nanoid } from 'nanoid';

const rainbowColors = ["#E74C3C", "#F39C12", "#F1C40F", "#2ECC71", "#3498DB", "#9B59B6", "#E91E63"]
let editor
const list = ref([]);
const areaMap = ref({});

const activeId = ref();

const setactiveNoteIndex = async(id) => {
  activeId.value = id;
  await nextTick()
  const links = document.querySelectorAll('.left a');
  console.log(links)
  links.forEach(link => {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      const url = decodeURIComponent(this.dataset.url);
      const fullUrl = url.startsWith('http') ? url : `https://${url}`;
      chrome.tabs.create({ url: fullUrl });
    });
  });
  chrome.storage.sync.set({
    memId: activeId.value,
  }, () => {
    console.log(activeId.value,'activeId.value');
  });

};
const edit = ref(false)
const menu = ref(null)
const cur = ref()
const input = ref()
const addNote = () => {
  const newNote = {
    title: `便签${list.value.length + 1}`,
    html: "",
    md: "",
    bg: rainbowColors[list.value.length % rainbowColors.length],
    id: nanoid()
  };
  list.value.push(newNote);
  activeId.value = newNote.id;
  areaMap.value[newNote.id]=list.value.length-1
  saveAreaMap()
  saveContent()
  chrome.storage.sync.set({
    memId: activeId.value,
  }, () => {
    console.log(activeId.value, 'activeId.value');
  });
};

const reallyIndex = computed(() => list.value.findIndex((item) => item.id === activeId.value))
onMounted(async () => {
  var el = document.getElementById('items');
  Sortable.create(el,{
  
    onEnd: async(evt) => {
      // 获取拖拽后的新位置
      const newIndex = evt.newIndex
      const oldIndex = evt.oldIndex
      const [movedItem] = list.value.splice(oldIndex, 1)
      list.value.splice(newIndex, 0, movedItem)
      
      // 重建映射对象
      areaMap.value = {};
      list.value.forEach((item, index) => {
        console.log(item,'item')
        areaMap.value[item.id] = index; // 按新顺序建立 ID → 索引映射
      });
      saveAreaMap()
    }
  });
  
  const result = await chrome.storage.sync.get(['notes', 'memId', 'areaMap','tagaCZR2aVk7AefIhi_fCqhu']);
  console.log(result.areaMap, 'result.areaMap')
  console.log(result.memId, 'result.memId')
  areaMap.value =result.areaMap??{}
  if (Object.keys(areaMap.value).length===0) {
    list.value = []
  } else {
    // 将 Object.keys().forEach 改为 for...of 循环
    const keys = Object.keys(areaMap.value);
    let data = []
    for (const item of keys) {
        // 同步获取存储数据
      let res = await chrome.storage.sync.get(`tag${item}`);
      console.log(res,'res1')
      if (!res[`tag${item}`]){
        res = await chrome.storage.local.get(`tag${item}`)
        console.log(res, 'res2')
      }
      if (!res[`tag${item}`]){
        data[areaMap.value[item]] = null
        continue
      }
      console.log(res, `tag${item}`, 'res3')
      const compressed = res[`tag${item}`];
      console.log(res)
      const jsonStr = LZString.decompressFromUTF16(compressed);

      const originalData = JSON.parse(jsonStr);
      data[areaMap.value[item]] = originalData
      }
      for (const item of data) {
        if(item){
          list.value.push(item);
        }
      }
    console.log(list.value, 'data')

  }

  if (result.memId){
    activeId.value = result.memId
    await nextTick()
    const links = document.querySelectorAll('.left a');
    console.log(links)
    links.forEach(link => {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        const url = decodeURIComponent(this.dataset.url);
        const fullUrl = url.startsWith('http') ? url : `https://${url}`;
        chrome.tabs.create({ url: fullUrl });
      });
    });
  }
  document.addEventListener('click', (e) => {
    const input = document.querySelector('.edit-input');

    // 判断点击目标
    if (!menu.value.contains(e.target) && e.target !== input) {
      menu.value.style.display = 'none';
    }
  });
  
  editor = new Editor({
    el: document.querySelector('#editor'),
    height: '50vw',
    initialEditType: 'markdown',
    previewStyle: 'vertical',
    customHTMLRenderer: {
      link(node) {
        return {
          type: 'openTag',
          tagName: 'a',
          attributes: {
            href: '#',
            'data-url': encodeURIComponent(node.destination),
          }
        };
      },
      image() {
        return {
          type: 'openTag',
          tagName: 'img',
          attributes: {
            style: 'width:100%;display:block;',
          }
        };
    }
    }
  });
  document.addEventListener('keypress', (event) => {
    if (event.key === 'Enter' && edit.value) {
      console.log(editor)
      editor.exec('saveContent');
    }
  });
  editor.insertToolbarItem(
    {
      groupIndex: 0, 
      itemIndex: 0   
    },
    {
      name: 'saveContent',
      tooltip: '保存内容',
      text: '💾',
      command: 'saveContent',
    },0
  );
  editor.addCommand('markdown', 'saveContent', async() => {
    edit.value = false
    list.value[reallyIndex.value].md = editor.getMarkdown()
    list.value[reallyIndex.value].html = editor.getHTML()
    saveContent(true)
    await nextTick()
    const links = document.querySelectorAll('.left a');
    console.log(links)
    links.forEach(link => {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        const url = decodeURIComponent(this.dataset.url);
        const fullUrl = url.startsWith('http') ? url : `https://${url}`;
        chrome.tabs.create({ url: fullUrl });
      });
    });
  });

})
function saveContent(shouldToast) {
  const jsonStr = JSON.stringify(list.value[reallyIndex.value]);
  const compressed = LZString.compressToUTF16(jsonStr); // UTF16压缩
  console.log(list.value[reallyIndex.value],'compressed')
  console.log(compressed,'compressed')
  console.log(`原始:${jsonStr.length}b, 压缩后:${compressed.length}b`);
  chrome.storage.sync.set({
    [`tag${activeId.value}`]: compressed,
  }, () => {
    if (chrome.runtime.lastError) {
      ElMessage.info("超过内存限制，降级")
      chrome.storage.local.set({
        [`tag${activeId.value}`]: compressed,
      }, () => {
        chrome.storage.sync.remove(`tag${activeId.value}`, () => {

        });
      });
    } else {
      chrome.storage.local.remove(`tag${activeId.value}`, () => {

      });
      if (shouldToast){
        ElMessage.success("保存成功")
      }
    }
  });
}
function saveAreaMap(){
  chrome.storage.sync.set({
    areaMap: areaMap.value,
  }, () => {
    console.log('数据已保存AreaMap');
  });
}
function handle(e) {
  if (list.value.length === 0) {
    return
  }
  edit.value = true
  editor.setMarkdown(list.value[reallyIndex.value].md)

  e.preventDefault();


}
function titleOperate(index, e) {
  e.preventDefault()
  cur.value = index
  menu.value.style.display = 'block';
  menu.value.style.left = `${e.clientX-270}px`;
  menu.value.style.top = `${e.clientY}px`;
}
function del() {
  if(cur.value===reallyIndex.value){
   activeId.value=null
    chrome.storage.sync.set({
      memId: null,
    }, () => {
      console.log('数据已保存');
    });
  }
  menu.value.style.display = 'none';
  const id = list.value[cur.value].id
  chrome.storage.sync.remove(`tag${id}`, () => {
    
  });
  list.value.splice(cur.value, 1)
  // 重建映射对象
  areaMap.value = {};
  list.value.forEach((item, index) => {
    areaMap.value[item.id] = index; // 按新顺序建立 ID → 索引映射
  });
  saveAreaMap()
  saveContent()
}
function modify(){
  list.value[cur.value].title=input.value
  input.value=''
  menu.value.style.display = 'none';
  saveContent()
}
</script>

<template>
  <div id="custom-menu" style="display: none;" ref="menu">
    <div class="menu-item" data-action="copy">
      <span class="menu-icon">✏️</span>
      <span class="menu-text" @click="modify">修改</span>
      <input @keyup.enter="modify" v-model="input" type="text" class="edit-input" placeholder="输入修改内容..." />
    </div>
    <div class="menu-item" @click="del">
      <span class="menu-icon">🗑️</span>
      <span class="menu-text">删除</span>
    </div>
  </div>
  <div id="editor" v-show="edit"></div>
  <div id="app">
    <div class="contain">
      <div class="left" @contextmenu="handle">
        <template v-if="list.length&&activeId">
          <p class="note-content" :style="{ color: list[reallyIndex]?.html ? '#000' : '#ccc' }"
            v-html="list[reallyIndex]?.html ? list[reallyIndex]?.html : '右键输入文本'"></p>
        </template>
        <p v-else class="note-content">右侧按钮添加便签</p>
      </div>
      <div class="right">
        <div id="items">
          <div v-for="(item, index) in list" :key="item.id" class="wrap" @click="()=>setactiveNoteIndex(item.id)"
            @contextmenu="(e) => titleOperate(index, e)">
            <div class="item" :style="{ 'background-color': item.bg }">
              <span class="title">{{ item.title }}</span>
              <el-color-picker @change="saveContent" v-model="item.bg" show-alpha :predefine="rainbowColors" size="small" />
            </div>
            <div class="line" :style="{ opacity: activeId === item.id ? 1 : 0 }"></div>
            <svg class="icon" :style="{ opacity: activeId === item.id ? 1 : 0 }" viewBox="0 0 1024 1024" version="1.1"
              xmlns="http://www.w3.org/2000/svg">
              <path d="M148.4 149.3v363.9h363.9z" fill="#FFFFFF"></path>
              <path
                d="M512.3 532.7H148.4c-10.8 0-19.5-8.7-19.5-19.5V149.3c0-7.9 4.8-15 12-18 7.3-3 15.7-1.4 21.2 4.2L526 499.4c5.6 5.6 7.2 14 4.2 21.2-2.9 7.3-10 12.1-17.9 12.1z m-344.4-39h297.4L167.9 196.3v297.4z"
                fill="#9A4DFF"></path>
              <path d="M330.3 695.2l182-182H148.4z" fill="#FFFFFF"></path>
              <path
                d="M330.3 714.7c-5 0-10-1.9-13.8-5.7l-182-182c-5.6-5.6-7.2-14-4.2-21.2 3-7.3 10.1-12 18-12h363.9c7.9 0 15 4.8 18 12 3 7.3 1.4 15.7-4.2 21.2L344 709c-3.7 3.8-8.7 5.7-13.7 5.7z m-134.9-182l134.9 134.9 134.9-134.9H195.4z"
                fill="#9A4DFF"></path>
              <path d="M876.2 877.2V513.3H512.3z" fill="#FFFFFF"></path>
              <path
                d="M876.2 896.7c-5.1 0-10.1-2-13.8-5.7L498.5 527c-5.6-5.6-7.2-14-4.2-21.2 3-7.3 10.1-12 18-12h363.9c10.8 0 19.5 8.7 19.5 19.5v363.9c0 7.9-4.7 15-12 18-2.4 1-5 1.5-7.5 1.5zM559.4 532.8l297.4 297.4V532.8H559.4z"
                fill="#9A4DFF"></path>
              <path d="M694.2 331.3L512.3 513.2h363.9z" fill="#FFFFFF"></path>
              <path
                d="M876.2 532.7H512.3c-7.9 0-15-4.7-18-12s-1.4-15.7 4.2-21.2l182-182c7.3-7.3 20.3-7.3 27.6 0l182 182c5.6 5.6 7.2 14 4.2 21.2-3.1 7.3-10.2 12-18.1 12z m-316.8-39h269.8l-135-134.9-134.8 134.9z"
                fill="#9A4DFF"></path>
              <path d="M148.3 877.1h363.9V513.2z" fill="#FFFFFF"></path>
              <path
                d="M512.2 896.6H148.3c-7.9 0-15-4.7-18-12s-1.4-15.7 4.2-21.2l363.9-363.9c5.6-5.6 14-7.2 21.2-4.2 7.3 3 12 10.1 12 18v363.9c0.1 10.7-8.6 19.4-19.4 19.4z m-316.8-39h297.4V560.3L195.4 857.6z"
                fill="#9A4DFF"></path>
              <path d="M694.3 695.2l-182-182v363.9z" fill="#FFFFFF"></path>
              <path
                d="M512.3 896.6c-2.5 0-5-0.5-7.5-1.5-7.3-3-12-10.1-12-18V513.2c0-7.9 4.8-15 12-18 7.3-3 15.7-1.3 21.2 4.2l182 182c3.7 3.7 5.7 8.6 5.7 13.8 0 5.2-2.1 10.1-5.7 13.8L526 891c-3.7 3.7-8.6 5.6-13.7 5.6z m19.5-336.3v269.8l134.9-134.9-134.9-134.9z"
                fill="#9A4DFF"></path>
              <path d="M876.2 149.3H512.3v363.9z" fill="#FFFFFF"></path>
              <path
                d="M512.3 532.7c-2.5 0-5-0.5-7.5-1.5-7.3-3-12-10.1-12-18V149.3c0-10.8 8.7-19.5 19.5-19.5h363.9c7.9 0 15 4.8 18 12 3 7.3 1.4 15.7-4.2 21.2L526.1 527c-3.7 3.7-8.7 5.7-13.8 5.7z m19.5-363.9v297.4l297.4-297.4H531.8z"
                fill="#9A4DFF"></path>
              <path d="M330.3 331.3l182 181.9V149.3z" fill="#FFFFFF"></path>
              <path
                d="M512.3 532.7c-5.1 0-10.1-2-13.8-5.7l-182-182c-7.6-7.6-7.6-20 0-27.6l182-182c5.6-5.6 14-7.2 21.2-4.2 7.3 3 12 10.1 12 18v363.9c0 7.9-4.7 15-12 18-2.4 1.1-4.9 1.6-7.4 1.6zM357.9 331.3l134.9 134.9V196.4L357.9 331.3z"
                fill="#9A4DFF"></path>
              <path d="M512.3 513.3m-74.3 0a74.3 74.3 0 1 0 148.6 0 74.3 74.3 0 1 0-148.6 0Z" fill="#FFFFFF"></path>
              <path
                d="M512.3 607c-51.7 0-93.8-42.1-93.8-93.8 0-51.7 42.1-93.8 93.8-93.8s93.8 42.1 93.8 93.8c0 51.8-42.1 93.8-93.8 93.8z m0-148.5c-30.2 0-54.8 24.6-54.8 54.8 0 30.2 24.6 54.8 54.8 54.8 30.2 0 54.8-24.6 54.8-54.8 0-30.2-24.6-54.8-54.8-54.8z"
                fill="#FF3399"></path>
            </svg>


          </div>
        </div>
        <div @click="addNote" class="wrap">
          <div class="item" style="height: 24px;display: flex;align-items: center;">
            <div>
              添加
            </div>
          </div>
          <div class="line" :style="{ opacity: !activeId  ? 1 : 0 }"></div>
          <svg class="icon" :style="{ opacity: !activeId ? 1 : 0 }" viewBox="0 0 1024 1024" version="1.1"
            xmlns="http://www.w3.org/2000/svg">
            <path d="M148.4 149.3v363.9h363.9z" fill="#FFFFFF"></path>
            <path
              d="M512.3 532.7H148.4c-10.8 0-19.5-8.7-19.5-19.5V149.3c0-7.9 4.8-15 12-18 7.3-3 15.7-1.4 21.2 4.2L526 499.4c5.6 5.6 7.2 14 4.2 21.2-2.9 7.3-10 12.1-17.9 12.1z m-344.4-39h297.4L167.9 196.3v297.4z"
              fill="#9A4DFF"></path>
            <path d="M330.3 695.2l182-182H148.4z" fill="#FFFFFF"></path>
            <path
              d="M330.3 714.7c-5 0-10-1.9-13.8-5.7l-182-182c-5.6-5.6-7.2-14-4.2-21.2 3-7.3 10.1-12 18-12h363.9c7.9 0 15 4.8 18 12 3 7.3 1.4 15.7-4.2 21.2L344 709c-3.7 3.8-8.7 5.7-13.7 5.7z m-134.9-182l134.9 134.9 134.9-134.9H195.4z"
              fill="#9A4DFF"></path>
            <path d="M876.2 877.2V513.3H512.3z" fill="#FFFFFF"></path>
            <path
              d="M876.2 896.7c-5.1 0-10.1-2-13.8-5.7L498.5 527c-5.6-5.6-7.2-14-4.2-21.2 3-7.3 10.1-12 18-12h363.9c10.8 0 19.5 8.7 19.5 19.5v363.9c0 7.9-4.7 15-12 18-2.4 1-5 1.5-7.5 1.5zM559.4 532.8l297.4 297.4V532.8H559.4z"
              fill="#9A4DFF"></path>
            <path d="M694.2 331.3L512.3 513.2h363.9z" fill="#FFFFFF"></path>
            <path
              d="M876.2 532.7H512.3c-7.9 0-15-4.7-18-12s-1.4-15.7 4.2-21.2l182-182c7.3-7.3 20.3-7.3 27.6 0l182 182c5.6 5.6 7.2 14 4.2 21.2-3.1 7.3-10.2 12-18.1 12z m-316.8-39h269.8l-135-134.9-134.8 134.9z"
              fill="#9A4DFF"></path>
            <path d="M148.3 877.1h363.9V513.2z" fill="#FFFFFF"></path>
            <path
              d="M512.2 896.6H148.3c-7.9 0-15-4.7-18-12s-1.4-15.7 4.2-21.2l363.9-363.9c5.6-5.6 14-7.2 21.2-4.2 7.3 3 12 10.1 12 18v363.9c0.1 10.7-8.6 19.4-19.4 19.4z m-316.8-39h297.4V560.3L195.4 857.6z"
              fill="#9A4DFF"></path>
            <path d="M694.3 695.2l-182-182v363.9z" fill="#FFFFFF"></path>
            <path
              d="M512.3 896.6c-2.5 0-5-0.5-7.5-1.5-7.3-3-12-10.1-12-18V513.2c0-7.9 4.8-15 12-18 7.3-3 15.7-1.3 21.2 4.2l182 182c3.7 3.7 5.7 8.6 5.7 13.8 0 5.2-2.1 10.1-5.7 13.8L526 891c-3.7 3.7-8.6 5.6-13.7 5.6z m19.5-336.3v269.8l134.9-134.9-134.9-134.9z"
              fill="#9A4DFF"></path>
            <path d="M876.2 149.3H512.3v363.9z" fill="#FFFFFF"></path>
            <path
              d="M512.3 532.7c-2.5 0-5-0.5-7.5-1.5-7.3-3-12-10.1-12-18V149.3c0-10.8 8.7-19.5 19.5-19.5h363.9c7.9 0 15 4.8 18 12 3 7.3 1.4 15.7-4.2 21.2L526.1 527c-3.7 3.7-8.7 5.7-13.8 5.7z m19.5-363.9v297.4l297.4-297.4H531.8z"
              fill="#9A4DFF"></path>
            <path d="M330.3 331.3l182 181.9V149.3z" fill="#FFFFFF"></path>
            <path
              d="M512.3 532.7c-5.1 0-10.1-2-13.8-5.7l-182-182c-7.6-7.6-7.6-20 0-27.6l182-182c5.6-5.6 14-7.2 21.2-4.2 7.3 3 12 10.1 12 18v363.9c0 7.9-4.7 15-12 18-2.4 1.1-4.9 1.6-7.4 1.6zM357.9 331.3l134.9 134.9V196.4L357.9 331.3z"
              fill="#9A4DFF"></path>
            <path d="M512.3 513.3m-74.3 0a74.3 74.3 0 1 0 148.6 0 74.3 74.3 0 1 0-148.6 0Z" fill="#FFFFFF"></path>
            <path
              d="M512.3 607c-51.7 0-93.8-42.1-93.8-93.8 0-51.7 42.1-93.8 93.8-93.8s93.8 42.1 93.8 93.8c0 51.8-42.1 93.8-93.8 93.8z m0-148.5c-30.2 0-54.8 24.6-54.8 54.8 0 30.2 24.6 54.8 54.8 54.8 30.2 0 54.8-24.6 54.8-54.8 0-30.2-24.6-54.8-54.8-54.8z"
              fill="#FF3399"></path>
          </svg>
        </div>
      </div>
    </div>
  </div>
</template>
<style>
a {
  color: #1a73e8;
  position: relative;
  display: inline-block;
  text-decoration: none;
}

a::before {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 0;
  width: 100%;
  height: 2px;
  background-color: #3498db;
  transform: scaleX(0);
  transform-origin: right;
  transition: transform 0.3s ease;
}

a:hover::before {
  transform: scaleX(1);
  transform-origin: left;
}
</style>
<style scoped>

.edit-input {
  display: block;
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
}
.menu-text {
  white-space: noWrap;
  margin-right: 6px;
}
#custom-menu {
  display: none;
  position: absolute;
  background: white;
  border-radius: 6px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
  z-index: 9999;
  min-width: 120px;
  padding: 5px 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  border: 1px solid rgba(0, 0, 0, 0.08);
  animation: fadeIn 0.15s ease-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.menu-item {
  padding: 8px 16px;
  color: #333;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
  display: flex;
  align-items: center;
}

.menu-item:hover {
  background: #f5f5f5;
  color: #1a73e8;
}

.menu-item::before {
  content: "";
  position: absolute;
  left: 8px;
  width: 3px;
  height: 0;
  background: #1a73e8;
  border-radius: 0 3px 3px 0;
  transition: height 0.2s;
}

.menu-item:hover::before {
  height: 16px;
}

.menu-item[data-action="delete"] {
  color: #d32f2f;
}

.menu-divider {
  height: 1px;
  background: rgba(0, 0, 0, 0.1);
  margin: 5px 0;
}

:deep(.el-color-picker__trigger) {
  border: none;
}

:deep(.el-color-picker__color) {
  border-color: #fff;
}

#editor {
  width: 80%;
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 999;
  background: #fff;
}

body {
  font-family: "Noto Sans SC", sans-serif;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background-color: #f8f4e9;
  color: var(--text-color);
}

.contain {
  display: flex;
  width: 750px;
  height: 560px;
  background-color: var(--bg-color);
  padding: 20px 30px 20px 20px;
  padding-right: 10px;
  border-radius: 12px;
  box-shadow: var(--shadow);
  transition: all 0.3s ease;
  gap: 20px;
}

.left {
  flex: 1;
  overflow: auto;
}
.left::-webkit-scrollbar {
  display: none;
  /* Chrome/Safari/Opera */
}
.right::-webkit-scrollbar {
  display: none;
  /* Chrome/Safari/Opera */
}
.right {
  height: 100%;
  overflow: auto;
}

.item {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  position: relative;
  width: 100%;
  max-width: 150px;
  border-bottom-right-radius: 18px;
  border-top-right-radius: 18px;
  background-color: var(--primary-color);
  color: white;
  padding: 2px 12px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: var(--shadow);

  text-align: center;

}
.title{
  overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100px;
}
/* .item:hover {
        background-color: var(--primary-hover);
        transform: translateX(-2px);
    } */

.wrap:last-child .item {
  background-color: #4d96ff;
}

.wrap:last-child .item:hover {
  background-color: #3a7bd5;
}

.note-content {
  margin-top: 0;
  font-size: 13px;
  color: #666;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

.wrap {
  display: flex;
  margin-bottom: 12px;
  align-items: center;
  position: relative;
  margin-right: 20px;
}

.wrap svg {
  width: 20px;
  height: 20px;
  position: absolute;
  animation: spin 2s linear infinite;
  right: -15px;
}

.wrap .line {
  /* position: absolute; */
  width: 20px;
  height: 1px;
  background-color: #9a4dff;
  right: -14px;
}
</style>
