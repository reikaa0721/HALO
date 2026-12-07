export function createAudio() {
  let ctx, mixer, enabled=false
  const tones = { click:[440], select:[450,680], build:[196,294,392,587], warn:[172,136], success:[262,330,392,523,659] }
  function play(cue) {
    if (!enabled || !ctx) return
    const now=ctx.currentTime
    tones[cue].forEach((frequency,index)=>{
      const oscillator=ctx.createOscillator(), envelope=ctx.createGain()
      const start=now+index*.066
      oscillator.type=cue==='warn'?'triangle':'sine'
      oscillator.frequency.value=frequency
      envelope.gain.setValueAtTime(.0001,start)
      envelope.gain.exponentialRampToValueAtTime(.18,start+.023)
      envelope.gain.exponentialRampToValueAtTime(.0001,start+.31)
      oscillator.connect(envelope).connect(mixer)
      oscillator.start(start)
      oscillator.stop(start+.33)
    })
  }
  return {
    async toggle(){
      if(!ctx){
        const Audio=window.AudioContext || window.webkitAudioContext
        if(!Audio) return false
        ctx=new Audio()
        mixer=ctx.createGain()
        mixer.gain.value=0
        mixer.connect(ctx.destination)
        for(const frequency of [41.2,61.8,82.4]){
          const drone=ctx.createOscillator(), gain=ctx.createGain()
          drone.frequency.value=frequency
          gain.gain.value=.032
          drone.connect(gain).connect(mixer)
          drone.start()
        }
      }
      await ctx.resume()
      enabled=!enabled
      mixer.gain.setTargetAtTime(enabled?.53:0,ctx.currentTime,.09)
      play('select')
      return enabled
    },
    play,
  }
}
