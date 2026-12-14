'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('EditVistaDesktop',Object.freeze({updates:Object.freeze({check:()=>ipcRenderer.invoke('editvista:check-updates')}),info:()=>ipcRenderer.invoke('editvista:desktop-info'),startup:Object.freeze({get:()=>ipcRenderer.invoke('editvista:startup-get'),set:enabled=>ipcRenderer.invoke('editvista:startup-set',enabled)})}));

