<template>
    <div class="time-container">
        <div class="input-group">
            <input type="text" v-model="hour" @input="formatInput('hour', 0, 23)" class="time-input" placeholder="0"
                maxlength="2" inputmode="numeric">
            <span class="separator">:</span>
            <input type="text" v-model="minute" @input="formatInput('minute', 0, 59)" class="time-input" placeholder="0"
                maxlength="2" inputmode="numeric">
        </div>

        <input type="text" @keyup.enter="addTimer" v-model="newTask" class="task-input" placeholder="输入定时任务描述">

        <button @click="addTimer" class="add-btn">
            <span>添加定时器</span>
            <svg class="icon" viewBox="0 0 24 24">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
            </svg>
        </button>
    </div>
    <div class="timer-list">
        <div v-for="(timer,index) in timers" class="items">
            <div class="tit" v-if="!timer.edit" @dblclick="timer.edit=true">{{ timer?.title }}</div>
            <el-input class="tit" v-else v-model="timer.title" style="height: 46px;font-size: 30px;padding: 0 10px;" @keyup.enter="timer.edit = false"></el-input>
            <div style="display: flex;align-items: center;justify-content: center;gap: 20px;">
                <div class="remainTime">剩余时间:</div>
                <div class="input-group">
                    <input style="width: 20px;
    height: 10px;" type="text" v-model="timer.hour" @input="formatInput('hour', 0, 23)" class="time-input"
                        placeholder="0" maxlength="2" inputmode="numeric">
                    <span class="separator">:</span>
                    <input style="width: 20px;
    height: 10px;" type="text" v-model="timer.minute" @input="formatInput('minute', 0, 59)" class="time-input"
                        placeholder="0" maxlength="2" inputmode="numeric">
                </div>
            </div>
            <div class="action-buttons">
                <div class="action-btn delete-btn" @click="()=>del(index)">删除</div>
                <div class="action-btn save-btn" @click="()=>save(index)">保存</div>
            </div>
        </div>
    </div>
</template>
<script setup>
import { ref,onMounted, reactive } from 'vue';
import { nanoid } from 'nanoid';
import { ElMessage,ElInput } from 'element-plus';
const hour = ref('0'); // 初始化为0
const minute = ref('0'); // 初始化为0
const newTask = ref('');
const timers = reactive([]);

const formatInput = (type, min, max) => {
    const target = type === 'hour' ? hour : minute;
    let value = target.value.replace(/\D/g, ''); // 过滤非数字

    // 空值处理
    if (value === '') {
        target.value = '0'; // 清空时重置为0
        return;
    }

    // 范围限制
    let numValue = parseInt(value) || 0;
    numValue = Math.max(min, Math.min(max, numValue));
    target.value = numValue.toString(); // 直接显示数字
};
onMounted(()=>{
    chrome.alarms.getAll((alarms) => {
        alarms.forEach(alarm => {
            chrome.storage.local.get(alarm.name, (result) => {
                const data = result[alarm.name];
                const currentTime = Date.now();
                const timeDiffMs = currentTime - data.start;
                // 3. 转换为分钟（四舍五入到整数）
                const minutesPassed = Math.round(timeDiffMs / (1000 * 60));
                const totalMinutes = data.continueTime-minutesPassed
                data.hour = Math.floor(totalMinutes / 60); // 取整小时数
                data.minute = totalMinutes % 60; 
                data.id = alarm.name
                timers.push(data)
                console.log("闹钟读取:", data, result, alarm.name);
            });
        });
    });
})
function del(i){
    chrome.alarms.clear(timers[i].id, (wasCleared) => {
        if (wasCleared) {
            ElMessage.success("删除成功")
        } else {
            ElMessage.success("未找到")
        }
        timers.splice(i,1)
    });
}
function save(i){
    const {id,hour,minute,title} = timers[i]
    chrome.alarms.create(id, { delayInMinutes: (+hour) * 60 + (+minute) }, () => {
        if (chrome.runtime.lastError) {
            ElMessage.error('创建失败')
        } else {
            chrome.storage.local.set({
                [id]: {
                    title,
                    start: Date.now(),
                    continueTime: (+hour) * 60 + (+minute)
                }
            }, () => {
                if (chrome.runtime.lastError) {
                    console.error('存储失败:', chrome.runtime.lastError);
                } else {
                    ElMessage.success('更新成功');
                    timers[i].edit=false
                }
            });
        }
    });
}
function addTimer(){
    const id = nanoid(8)
    chrome.alarms.create(id, { delayInMinutes: (+hour.value)*60+(+minute.value) }, () => {
        if (chrome.runtime.lastError) {
            ElMessage.error('创建失败')
        } else {
            chrome.storage.local.set({
                [id]: {
                    title: newTask.value,
                    start: Date.now(),
                    continueTime: (+hour.value) * 60 + (+minute.value)
                }
            }, () => {
                if (chrome.runtime.lastError) {
                    console.error('存储失败:', chrome.runtime.lastError); 
                } else {
                    ElMessage.success('创建成功');
                    setTimeout(() => {
                    window.close();
                    }, 800);
                }
            });
        }
    });
}
</script>
<style scoped>
.items{
    background-color: #eee;
    padding: 20px 0;
    border-radius: 10px;
}
.remainTime{
    font-size: 24px;
}
.action-buttons {
    display: flex;
    gap: 0.8rem;
    justify-content: center;
    margin-top: 20px;
    font-size: 20px;
}
/* 通用按钮样式 */
.action-btn {
    padding: 8px 16px;
    border-radius: 6px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    gap: 6px;
    border: none;
}

/* 删除按钮 */
.delete-btn {
    background: #fff0f0;
    color: #e53e3e;
}

.delete-btn:hover {
    background: #fde8e8;
}

/* 保存按钮 */
.save-btn {
    background: #ebf8ff;
    color: #3182ce;
}

.save-btn:hover {
    background: #bee3f8;
    color: #2b6cb0;
}
.tit{
    text-align: center;
    font-size: 40px;
    font-weight: 600;
    margin-bottom: 20px;
}
.time-container {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 22px;
    background: linear-gradient(145deg, #ffffff, #f5fbff);
    border-radius: 18px;
    box-shadow:
        0 6px 25px rgba(0, 105, 255, 0.08),
        0 2px 4px rgba(0, 0, 0, 0.05);
    transition: all 0.35s cubic-bezier(0.25, 0.8, 0.25, 1);
    border: 1px solid #e1f0ff;
}

.time-container:hover {
    box-shadow: 0 8px 30px rgba(0, 120, 255, 0.15);
    transform: translateY(-2px);
}

.input-group {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
}

.time-input {
    width: 75px;
    height: 55px;
    padding: 14px;
    border: 2px solid #d8ebff;
    border-radius: 14px;
    font-size: 24px;
    font-weight: 700;
    text-align: center;
    color: #0d6efd;
    background: #f8fbff;
    transition:
        border-color 0.3s ease,
        box-shadow 0.3s ease;
}

.time-input:focus {
    border-color: #3d8bfd;
    box-shadow:
        0 0 0 3px rgba(61, 139, 253, 0.2),
        0 4px 12px rgba(61, 139, 253, 0.15);
    outline: none;
}

.separator {
    font-size: 24px;
    font-weight: 800;
    color: #4a9bc5;
    margin: 0 4px;
}

.task-input {
    padding: 15px 18px;
    border: 2px solid #e1f0ff;
    border-radius: 14px;
    font-size: 16px;
    background: #f8fbff;
    transition: all 0.3s ease;
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.03);
}

.task-input:focus {
    border-color: #3d8bfd;
    box-shadow:
        inset 0 1px 3px rgba(0, 0, 0, 0.05),
        0 0 0 3px rgba(61, 139, 253, 0.15);
    outline: none;
}

.task-input::placeholder {
    color: #8ab9e6;
    font-weight: 500;
}

.add-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 14px;
    border: none;
    border-radius: 14px;
    background: linear-gradient(to right, #3d8bfd, #0d6efd);
    color: white;
    font-size: 17px;
    font-weight: 600;
    cursor: pointer;
    transition:
        transform 0.2s ease,
        box-shadow 0.3s ease;
    box-shadow: 0 4px 14px rgba(13, 110, 253, 0.3);
}

.add-btn:hover {
    transform: translateY(-2px);
    box-shadow:
        0 6px 18px rgba(13, 110, 253, 0.4),
        0 2px 4px rgba(0, 0, 0, 0.05);
}

.add-btn:active {
    transform: translateY(1px);
}

.icon {
    width: 20px;
    height: 20px;
    fill: white;
}

.timer-manager {
    max-width: 600px;
    margin: 0 auto;
    padding: 20px;
    font-family: 'Segoe UI', system-ui, sans-serif;
}

.timer-creator {
    background: linear-gradient(145deg, #f0f9ff, #e6f7ff);
    border-radius: 16px;
    padding: 22px;
    box-shadow: 0 4px 20px rgba(0, 120, 255, 0.15);
    margin-bottom: 30px;
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.time-input-group {
    display: flex;
    align-items: center;
    gap: 8px;
}

.time-input {
    width: 40px;
    height: 30px;
    padding: 12px;
    border: 2px solid #d1e9ff;
    border-radius: 12px;
    font-size: 18px;
    font-weight: 600;
    text-align: center;
    color: #1a73e8;
    background: white;
    transition: all 0.3s;
}

.time-input:focus {
    border-color: #4d90fe;
    box-shadow: 0 0 0 3px rgba(77, 144, 254, 0.2);
    outline: none;
}

.add-btn {
    padding: 14px;
    border: none;
    border-radius: 12px;
    background: linear-gradient(to right, #3d8bfd, #0d6efd);
    color: white;
    font-size: 17px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s;
    box-shadow: 0 4px 14px rgba(13, 110, 253, 0.25);
}

.add-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 18px rgba(13, 110, 253, 0.35);
}

.timer-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 20px;
}

.edit-group {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1;
}

.edit-input {
    width: 55px;
    height: 40px;
    padding: 8px;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    font-size: 16px;
    text-align: center;
}

.control-btn {
    padding: 10px 16px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
}

.update-btn {
    background: #20c997;
    color: white;
}

.update-btn:hover {
    background: #198754;
}

.delete-btn {
    background: #ff6b6b;
    color: white;
}

.delete-btn:hover {
    background: #dc3545;
}

.progress-bar {
    height: 8px;
    background: #e9ecef;
    border-radius: 4px;
    overflow: hidden;
}

.progress-fill {
    height: 100%;
    background: linear-gradient(to right, #3d8bfd, #0d6efd);
    border-radius: 4px;
    transition: width 0.5s ease;
}

</style>