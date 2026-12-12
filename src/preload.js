'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('EditVistaDesktop',Object.freeze({info:()=>ipcRenderer.invoke('editvista:desktop-info')}));

