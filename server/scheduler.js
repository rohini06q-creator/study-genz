class CSPTimetableGenerator {
  constructor(totalStudyHoursPerDay, breakPreference) {
    this.totalMinutesPerDay = totalStudyHoursPerDay * 60;
    this.breakPreference = breakPreference; // e.g. "Pomodoro short breaks"
    this.days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  }

  generate(topics) {
    // topics: Array of { title: string, durationMin: number, xpReward: number }
    const weeklyPlan = {
      Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: []
    };

    let currentDayIndex = 0;
    let currentDayMinutes = 0;
    
    // We assume the student starts studying at 4:00 PM (16:00) by default for demonstration, 
    // or we could base it on a dynamic preference. Let's use 16:00 as start.
    let startTimeMinutes = 16 * 60; // 4:00 PM
    
    // Determine block size vs breaks
    let blockMinutes = 45; // Default short block
    let breakMinutes = 10;
    
    if (this.breakPreference.toLowerCase().includes("long")) {
      blockMinutes = 90;
      breakMinutes = 20;
    }

    let remainingTopics = [...topics];

    while (remainingTopics.length > 0 && currentDayIndex < this.days.length) {
      const dayName = this.days[currentDayIndex];
      
      // If adding another block exceeds daily limit, move to next day
      if (currentDayMinutes + blockMinutes > this.totalMinutesPerDay) {
        currentDayIndex++;
        currentDayMinutes = 0;
        startTimeMinutes = 16 * 60; // Reset to 4:00 PM for next day
        continue;
      }

      // Pick the next topic (Greedy: largest/hardest first, or just sequentially)
      let currentTopic = remainingTopics[0];
      
      let actualBlockSize = Math.min(blockMinutes, currentTopic.durationMin);

      // Create study block
      weeklyPlan[dayName].push({
        time: this.formatTime(startTimeMinutes, startTimeMinutes + actualBlockSize),
        topic: currentTopic.title,
        type: "study",
        xp: Math.round(currentTopic.xpReward * (actualBlockSize / currentTopic.durationMin)),
        durationMinutes: actualBlockSize
      });

      startTimeMinutes += actualBlockSize;
      currentDayMinutes += actualBlockSize;
      currentTopic.durationMin -= actualBlockSize;

      if (currentTopic.durationMin <= 0) {
        // Topic finished
        remainingTopics.shift();
      }

      // Schedule a break if there's still time and topics left
      if (currentDayMinutes + breakMinutes <= this.totalMinutesPerDay && remainingTopics.length > 0) {
        weeklyPlan[dayName].push({
          time: this.formatTime(startTimeMinutes, startTimeMinutes + breakMinutes),
          topic: "Break",
          type: "break",
          xp: 0,
          durationMinutes: breakMinutes
        });
        startTimeMinutes += breakMinutes;
        currentDayMinutes += breakMinutes;
      }
    }

    return weeklyPlan;
  }

  formatTime(startMin, endMin) {
    const formatStr = (min) => {
      let h = Math.floor(min / 60);
      let m = Math.floor(min % 60);
      let ampm = h >= 12 ? "PM" : "AM";
      if (h > 12) h -= 12;
      if (h === 0) h = 12;
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
    };
    return `${formatStr(startMin)} - ${formatStr(endMin)}`;
  }
}

module.exports = { CSPTimetableGenerator };
