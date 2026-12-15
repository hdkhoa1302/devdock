importScripts("../assets/pattern.js");
self.onmessage = ({ data }) => self.postMessage(self.matches(...data));
