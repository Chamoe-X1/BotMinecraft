const mineflayer = require('mineflayer')

const bot = mineflayer.createBot({
  host: '163.5.201.11', 
  port: 12857,             
  username: 'Gojo_Wakana', 
  auth: 'offline',         
  version: '1.21.8',
  checkTimeoutInterval: 60000
})

let isFishing = false
let fishingBobberId = null
let yAwalKail = null 

// DAFTAR MAKANAN AMAN (Bisa kamu tambahkan sendiri nama itemnya pakai bahasa inggris)
const MAKANAN_AMAN = [
  'bread', 
  'cooked_beef', 
  'cooked_chicken', 
  'cooked_porkchop', 
  'cooked_mutton', 
  'cooked_salmon', 
  'cooked_cod', 
  'baked_potato', 
  'apple', 
  'carrot'
]

// FUNGSI CEK LAPAR DAN AUTO MAKAN
async function cekLaparDanMakan() {
  // Minecraft menganggap lapar jika poin food kurang dari 20 (Full = 20)
  // Kita set bot akan makan jika poin food kurang dari atau sama dengan 14 (berkurang 3 poin roti)
  if (bot.food <= 14) {
    console.log(`Bot lapar! Poin makanan saat ini: ${bot.food}. Mencari makanan di inventori...`)
    
    // Cari apakah ada makanan aman di dalam inventori bot
    const makanan = bot.inventory.items().find(item => MAKANAN_AMAN.includes(item.name))

    if (makanan) {
      // Jika sedang memancing, stop sebentar biar kailnya tidak mengganggu proses makan
      const statusMancingSebelumnya = isFishing
      isFishing = false
      fishingBobberId = null
      yAwalKail = null

      try {
        bot.chat('Aduh lapar, saya makan sebentar ya!')
        // Paksa bot memegang makanan tersebut
        await bot.equip(makanan, 'hand')
        await bot.waitForTicks(5)
        
        // Memakan makanan tersebut sampai kenyang
        await bot.consume()
        console.log('Bot selesai makan!')
        
        // Kembalikan status mancing jika sebelumnya sedang mancing
        if (statusMancingSebelumnya) {
          isFishing = true
          // Jeda sebentar sebelum melempar pancingan kembali
          setTimeout(lemparKailMurni, 1500)
        }
      } catch (err) {
        console.log('Gagal memakan item:', err.message)
        // Jika gagal, kembalikan status mancing agar tidak macet
        isFishing = statusMancingSebelumnya
        if (isFishing) lemparKailMurni()
      }
    } else {
      console.log('⚠️ Bot lapar tapi TIDAK ADA makanan aman di inventori!')
      bot.chat('Saya lapar sekali tapi tidak punya makanan!')
    }
  }
}

// FUNGSI LEMPAR KAIL
async function lemparKailMurni() {
  if (!isFishing) return
  
  // SEBELUM LEMPAR: Cek dulu apakah lapar, kalau lapar dia makan dulu baru melempar kail
  if (bot.food <= 14) {
    await cekLaparDanMakan()
    return
  }

  bot.updateHeldItem()
  const rod = bot.inventory.items().find(item => item.name === 'fishing_rod')
  const equippedRod = bot.heldItem && bot.heldItem.name === 'fishing_rod'

  if (rod || equippedRod) {
    try {
      await bot.equip(rod || bot.heldItem, 'hand')
      await bot.waitForTicks(5)

      fishingBobberId = null
      yAwalKail = null 

      bot.activateItem()
      console.log('Kail dilempar murni! Menunggu kail tenang di atas air...')

      setTimeout(() => {
        if (!isFishing) return
        const entities = Object.values(bot.entities)
        const bobber = entities.find(e => (e.name === 'fishing_bobber' || e.objectType === 'Fishing Bobber') && e.position)
        
        if (bobber) {
          fishingBobberId = bobber.id
          yAwalKail = bobber.position.y 
          console.log(`Kail stabil di Y: ${yAwalKail.toFixed(2)}. Bot SIAGA!`)
        }
      }, 2500)

    } catch (err) {
      console.log('Gagal melempar kail:', err.message)
      setTimeout(lemparKailMurni, 3000)
    }
  } else {
    bot.chat('Pancingan saya mana? Tolong lempari saya pancingan!')
    isFishing = false
  }
}

// DETEKSI KETIKA KAIL TENGGELAM
bot.on('entityUpdate', (entity) => {
  if (!isFishing || !fishingBobberId || yAwalKail === null) return

  if (entity.id === fishingBobberId && entity.position) {
    const selisihY = yAwalKail - entity.position.y

    if (selisihY > 0.25) {
      console.log(`Kail tersedot kebawah sejauh ${selisihY.toFixed(2)} blok! Menarik ikan...`)
      
      fishingBobberId = null
      yAwalKail = null
      
      bot.activateItem() 

      setTimeout(() => {
        if (isFishing) {
          console.log('Siklus otomatis: Melempar kail lagi...')
          lemparKailMurni()
        }
      }, 2000)
    }
  }
})

// DETEKSI OTOMATIS JIKA LAPAR DI TENGAH JALAN (Berdasarkan update data server)
bot.on('health', () => {
  if (bot.food <= 14 && isFishing) {
    console.log('Mendeteksi lapar dari event health update...')
    // Jika bot sedang tidak sibuk menarik kail (bobber tidak sedang ditarik), dia bisa makan
    if (fishingBobberId) {
      isFishing = false
      fishingBobberId = null
      yAwalKail = null
      bot.activateItem() // Tarik pancingan dulu biar aman
      setTimeout(cekLaparDanMakan, 1000)
    }
  }
})

bot.on('spawn', () => {
  console.log(`${bot.username} Online di server!`)
})

// REMOTE CHAT
bot.on('chat', async (username, message) => {
  if (message === 'lihat') {
    const playerFilter = (entity) => entity.type === 'player' && entity.username === username
    const playerEntity = bot.nearestEntity(playerFilter)
    
    if (playerEntity) {
      await bot.lookAt(playerEntity.position.offset(0, 1.0, 0), true)
      bot.chat('Sudah mengunci arah kolam air! Ketik "mancing" untuk gas.')
    } else {
      bot.chat('Kamu di mana? Dekati aku dulu.')
    }
  }

  if (message === 'mancing') {
    if (!isFishing) {
      isFishing = true
      bot.chat('Gojo Wakana mulai memancing dengan deteksi Kedalaman Air & Auto Makan!')
      lemparKailMurni()
    } else {
      bot.chat('Saya sudah sedang memancing.')
    }
  }
  
  if (message === 'stop') {
    isFishing = false
    fishingBobberId = null
    yAwalKail = null
    bot.chat('Berhenti memancing.')
  }
})

// ANTI AFK KICK
setInterval(() => {
  if (bot.entity && !isFishing) {
    bot.setControlState('jump', true)
    setTimeout(() => bot.setControlState('jump', false), 500)
  }
}, 20000)

bot.on('kicked', (reason) => console.log('Bot di-kick karena:', reason))
bot.on('error', (err) => console.log('Error:', err.message))
bot.on('end', () => console.log('Koneksi terputus.'))