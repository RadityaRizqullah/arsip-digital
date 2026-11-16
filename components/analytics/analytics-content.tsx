"use client"

import { Card } from "@/components/ui/card"
import { TrendingUp, TrendingDown, Users, CheckCircle, Clock, Target } from "lucide-react"

const stats = [
  { title: "Total Tasks Completed", value: "247", change: "+12%", trend: "up", icon: CheckCircle },
  { title: "Active Projects", value: "12", change: "+3", trend: "up", icon: Target },
  { title: "Team Members", value: "24", change: "-2", trend: "down", icon: Users },
  { title: "Avg. Completion Time", value: "2.3", subtitle: "days", change: "-0.5", trend: "up", icon: Clock },
]

const monthlyData = [
  { month: "Jan", tasks: 45, projects: 8 },
  { month: "Feb", tasks: 52, projects: 9 },
  { month: "Mar", tasks: 48, projects: 10 },
  { month: "Apr", tasks: 61, projects: 11 },
  { month: "May", tasks: 55, projects: 12 },
  { month: "Jun", tasks: 67, projects: 12 },
]

export function AnalyticsContent() {
  const maxTasks = Math.max(...monthlyData.map((d) => d.tasks))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <Card
            key={stat.title}
            className="bg-card text-foreground p-4 border border-border/80 shadow-xs"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-primary/10 rounded-md">
                  <stat.icon className="w-4 h-4 text-primary" />
                </div>
                <h3 className="text-xs font-medium text-muted-foreground">{stat.title}</h3>
              </div>
            </div>
            <p className="text-2xl font-semibold tracking-tight font-mono mb-2">
              {stat.value}
              {stat.subtitle && <span className="text-sm font-sans font-normal text-muted-foreground ml-1">{stat.subtitle}</span>}
            </p>
            <div className="flex items-center gap-1.5 text-xs">
              {stat.trend === "up" ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              )}
              <span className={stat.trend === "up" ? "text-emerald-600 dark:text-emerald-400 font-mono" : "text-rose-600 dark:text-rose-400 font-mono"}>{stat.change}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 border border-border/80 shadow-xs">
          <h3 className="font-semibold text-base mb-4">Monthly Task Completion</h3>
          <div className="space-y-4">
            {monthlyData.map((data) => (
              <div
                key={data.month}
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-xs">{data.month}</span>
                  <span className="text-xs text-muted-foreground font-mono">{data.tasks} tasks</span>
                </div>
                <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${(data.tasks / maxTasks) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 border border-border/80 shadow-xs">
          <h3 className="font-semibold text-base mb-4">Project Distribution</h3>
          <div className="space-y-3">
            {[
              { name: "In Progress", count: 8, color: "bg-blue-500" },
              { name: "Completed", count: 15, color: "bg-emerald-600" },
              { name: "Pending", count: 5, color: "bg-amber-500" },
              { name: "On Hold", count: 2, color: "bg-slate-400" },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between p-3 rounded-md border border-border/70 bg-muted/20"
              >
                <div className="flex items-center gap-2.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                  <span className="text-sm font-medium">{item.name}</span>
                </div>
                <span className="text-lg font-semibold font-mono text-foreground">{item.count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
